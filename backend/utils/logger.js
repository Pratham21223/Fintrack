const fs = require("fs");
const path = require("path");
const config = require("../config");

// Serverless platforms (Vercel, AWS Lambda) ship a read-only filesystem. Writing
// a log file there crashes the function at import time, so log to stdout only.
const isServerless = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME,
);

const resolveLogFile = () => {
  if (isServerless || !config.logging?.file) return null;
  return path.isAbsolute(config.logging.file)
    ? config.logging.file
    : path.resolve(__dirname, "..", config.logging.file);
};

const createFileStream = (logFile) => {
  if (!logFile) return null;

  try {
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    const stream = fs.createWriteStream(logFile, { flags: "a" });
    stream.on("error", (err) => {
      process.stderr.write(`Log file error: ${err.message}\n`);
    });
    return stream;
  } catch (err) {
    process.stderr.write(
      `Log file disabled (${err.message}); logging to stdout only\n`,
    );
    return null;
  }
};

const fileStream = createFileStream(resolveLogFile());

const formatArg = (arg) => {
  if (arg instanceof Error) return arg.stack || arg.message;
  if (typeof arg === "object" && arg !== null) {
    try {
      return JSON.stringify(arg);
    } catch {
      return String(arg);
    }
  }
  return String(arg);
};

const write = (level, args) => {
  const line = `[${new Date().toISOString()}] ${level} ${args
    .map(formatArg)
    .join(" ")}\n`;

  process.stdout.write(line);
  if (fileStream && fileStream.writable) fileStream.write(line);
};

const logger = {
  info: (...args) => write("INFO", args),
  error: (...args) => write("ERROR", args),
  fileStream,
};

module.exports = logger;
