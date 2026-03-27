const http = require("http");
const fs = require("fs");
const path = require("path");

loadEnvFile();

const PORT = process.env.PORT || 3000;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer(async (request, response) => {
  if (request.method === "GET" || request.method === "HEAD") {
    return serveStaticFile(request, response);
  }

  if (request.method === "POST" && request.url === "/api/comeback-plan") {
    return handlePlanRequest(request, response);
  }

  if (request.method === "POST" && request.url === "/api/daily-reset") {
    return handleDailyResetRequest(request, response);
  }

  sendJson(response, 404, { error: "Route not found." });
});

server.listen(PORT, () => {
  console.log(`RebuildMe AI is running at http://localhost:${PORT}`);
});

function serveStaticFile(request, response) {
  const requestPath = new URL(request.url, `http://${request.headers.host}`).pathname;
  const safePath = requestPath === "/" ? "/index.html" : requestPath;
  const filePath = path.join(__dirname, safePath);

  if (!filePath.startsWith(__dirname)) {
    response.writeHead(403);
    response.end("Access denied.");
    return;
  }

  fs.readFile(filePath, (error, fileContent) => {
    if (error) {
      response.writeHead(404);
      response.end("File not found.");
      return;
    }

    const extension = path.extname(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extension] || "application/octet-stream",
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }

    response.end(fileContent);
  });
}

async function handlePlanRequest(request, response) {
  try {
    validateApiKey();
    const body = await getRequestBody(request);
    const { situation, goals, challenges } = JSON.parse(body);

    validateFormFields({ situation, goals, challenges });

    const parsedOutput = await requestOpenAI({
      prompt: buildPrompt({ situation, goals, challenges }),
      schemaName: "comeback_plan",
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          plan: {
            type: "array",
            items: { type: "string" },
            minItems: 4,
            maxItems: 7,
          },
          dailyRoutine: {
            type: "array",
            items: { type: "string" },
            minItems: 4,
            maxItems: 7,
          },
          motivation: {
            type: "string",
          },
        },
        required: ["plan", "dailyRoutine", "motivation"],
      },
    });

    sendJson(response, 200, parsedOutput);
  } catch (error) {
    handleRequestError(response, error, "Unable to create a comeback plan right now.");
  }
}

async function handleDailyResetRequest(request, response) {
  try {
    validateApiKey();
    const body = await getRequestBody(request);
    const { situation, goals, challenges } = JSON.parse(body);

    validateFormFields({ situation, goals, challenges });

    const parsedOutput = await requestOpenAI({
      prompt: buildDailyResetPrompt({ situation, goals, challenges }),
      schemaName: "daily_reset",
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          dailyPlan: {
            type: "array",
            items: { type: "string" },
            minItems: 3,
            maxItems: 6,
          },
          motivation: {
            type: "string",
          },
        },
        required: ["dailyPlan", "motivation"],
      },
    });

    sendJson(response, 200, parsedOutput);
  } catch (error) {
    handleRequestError(response, error, "Unable to create a daily reset right now.");
  }
}

function buildPrompt({ situation, goals, challenges }) {
  return `Create a comeback coaching response based on the information below.

Current situation:
${situation}

Goals:
${goals}

Biggest challenges:
${challenges}

Return:
1. A step-by-step life improvement plan with simple action steps.
2. A daily routine that feels realistic for a beginner.
3. Motivational advice in a warm and encouraging tone.

Keep the advice practical, uplifting, and easy to follow.`;
}

function buildDailyResetPrompt({ situation, goals, challenges }) {
  return `Create a focused daily reset based on the information below.

Current situation:
${situation}

Goals:
${goals}

Biggest challenges:
${challenges}

Return:
1. A simple daily plan for today with realistic steps the user can start right away.
2. A short motivational message that helps the user reset mentally and take action.

Keep it calming, practical, and supportive for a beginner.`;
}

function extractStructuredOutput(result) {
  if (result.output_text) {
    return JSON.parse(result.output_text);
  }

  const textContent = result.output
    ?.flatMap((item) => item.content || [])
    ?.find((contentItem) => contentItem.text)?.text;

  if (!textContent) {
    throw new Error("No structured content was returned from OpenAI.");
  }

  return JSON.parse(textContent);
}

async function requestOpenAI({ prompt, schemaName, schema }) {
  const openAIResponse = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text:
                "You are a supportive life coach. Create practical, kind, beginner-friendly advice. Keep it clear, realistic, and encouraging.",
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: prompt,
            },
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: schemaName,
          strict: true,
          schema,
        },
      },
    }),
  });

  const result = await openAIResponse.json();

  if (!openAIResponse.ok) {
    const apiMessage =
      result.error && result.error.message
        ? result.error.message
        : "OpenAI request failed.";
    throw new Error(apiMessage);
  }

  return extractStructuredOutput(result);
}

function validateApiKey() {
  if (!OPENAI_API_KEY) {
    const error = new Error(
      "Missing OPENAI_API_KEY. Add it to a .env file before running the app."
    );
    error.statusCode = 500;
    throw error;
  }
}

function validateFormFields({ situation, goals, challenges }) {
  if (!situation || !goals || !challenges) {
    const error = new Error("Please fill in all form fields before submitting.");
    error.statusCode = 400;
    throw error;
  }
}

function handleRequestError(response, error, fallbackMessage) {
  const statusCode = error.statusCode || 500;

  sendJson(response, statusCode, {
    error: error.message || fallbackMessage,
  });
}

function getRequestBody(request) {
  return new Promise((resolve, reject) => {
    let data = "";

    request.on("data", (chunk) => {
      data += chunk;
    });

    request.on("end", () => {
      resolve(data);
    });

    request.on("error", (error) => {
      reject(error);
    });
  });
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(payload));
}

function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");

  if (!fs.existsSync(envPath)) {
    return;
  }

  const envFile = fs.readFileSync(envPath, "utf8");
  const lines = envFile.split(/\r?\n/);

  for (const line of lines) {
    if (!line || line.trim().startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();

    if (key && !process.env[key]) {
      process.env[key] = value;
    }
  }
}
