// client.js
const io = require("socket.io-client");
const readline = require("readline");
const crypto = require("crypto");

const SERVER_URL = process.env.SERVER_URL || "http://localhost:3000";
const socket = io(SERVER_URL);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "> ",
});

let username = "";

function sha256hex(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

socket.on("connect", () => {
  console.log(`Connected to server ${SERVER_URL}`);

  rl.question("Enter your username: ", (input) => {
    username = input || `user-${Math.floor(Math.random() * 1000)}`;
    console.log(`Welcome, ${username}`);
    rl.prompt();
  });
});

socket.on("message", (data) => {
  // expect data: { username, message, hash, ... }
  const { username: senderUsername, message: senderMessage, hash: senderHash } = data;
  // compute local hash of received message
  const computed = senderMessage ? sha256hex(senderMessage) : null;

  if (senderHash && computed && senderHash !== computed) {
    // hash mismatch => message changed in transit (or sender lied)
    console.log(`\n*** WARNING: the message MAY HAVE BEEN CHANGED DURING TRANSMISSION ***`);
    console.log(`From: ${senderUsername}`);
    console.log(`Received message (modified): ${senderMessage}`);
    console.log(`Expected hash: ${senderHash}`);
    console.log(`Computed hash: ${computed}`);
    console.log(`(Do not fully trust this message)\n`);
  } else {
    // normal display (skip echo of own message)
    if (senderUsername !== username) {
      console.log(`${senderUsername}: ${senderMessage}`);
    }
  }
  rl.prompt();
});

socket.on("disconnect", () => {
  console.log("Server disconnected, Exiting...");
  rl.close();
  process.exit(0);
});

rl.on("line", (line) => {
  const text = line.trim();
  if (!text) { rl.prompt(); return; }
  const hash = sha256hex(text);
  // send package including hash
  socket.emit("message", { username, message: text, hash });
  rl.prompt();
});

rl.on("SIGINT", () => {
  console.log("\nExiting...");
  socket.disconnect();
  rl.close();
  process.exit(0);
});
