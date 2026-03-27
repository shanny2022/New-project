# RebuildMe AI - Your Personal Comeback Coach

A beginner-friendly web app built with HTML, CSS, and JavaScript.

## What it does

- Takes your current situation, goals, and biggest challenges
- Sends that information to the OpenAI API
- Generates:
  - a step-by-step comeback plan
  - a daily routine
  - motivational advice

## Project files

- `index.html` - the page structure
- `style.css` - the design and layout
- `script.js` - browser-side form handling and rendering
- `server.js` - small Node.js server that safely calls the OpenAI API

## How to run it

1. Copy `.env.example` to `.env`
2. Add your real OpenAI API key to `.env`
3. Run:

```bash
node server.js
```

4. Open `http://localhost:3000`

## Why there is a server file

The OpenAI API key should stay private. If you put the API key directly in frontend JavaScript, anyone visiting the app could see it. The small `server.js` file keeps the key safe on the server side.
