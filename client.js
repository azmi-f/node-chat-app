// client.js
const io = require("socket.io-client");
const readline = require("readline");
const crypto = require("crypto");

// koneksi ke server
const SERVER_URL = process.env.SERVER_URL || "http://localhost:3000";
const socket = io(SERVER_URL);

// readline untuk input CLI
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "> ",
});

// generate RSA keypair untuk tiap client
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
});

// simpan key dalam format PEM string
const publicKeyPem = publicKey.export({ type: "pkcs1", format: "pem" });
const privateKeyPem = privateKey.export({ type: "pkcs1", format: "pem" });

let username = "";
let targetUsername = ""; // user target untuk secret chat
const users = new Map(); // simpan username -> publicKey

// fungsi enkripsi & dekripsi
function encryptMessage(publicKeyPem, message) {
  return crypto
    .publicEncrypt(publicKeyPem, Buffer.from(message))
    .toString("base64");
}

function decryptMessage(privateKeyPem, encryptedMessage) {
  return crypto
    .privateDecrypt(privateKeyPem, Buffer.from(encryptedMessage, "base64"))
    .toString("utf8");
}

// koneksi ke server
socket.on("connect", () => {
  console.log(`Connected to the server ${SERVER_URL}`);

  rl.question("Enter your username: ", (input) => {
    username = input || `user-${Math.floor(Math.random() * 1000)}`;
    console.log(`Welcome, ${username} to the chat`);

    // register public key ke server
    socket.emit("registerPublicKey", {
      username,
      publicKey: publicKeyPem,
    });

    rl.prompt();

    rl.on("line", (message) => {
      if (!message.trim()) {
        rl.prompt();
        return;
      }

      // perintah khusus
      if ((match = message.match(/^!secret (\w+)$/))) {
        targetUsername = match[1];
        console.log(`Now secretly chatting with ${targetUsername}`);
      } else if (message.match(/^!exit$/)) {
        console.log(`No more secretly chatting with ${targetUsername}`);
        targetUsername = "";
      } else {
        if (targetUsername) {
          // secret chat mode
          const targetKey = users.get(targetUsername);
          if (!targetKey) {
            console.log(`No public key for ${targetUsername}`);
          } else {
            const encrypted = encryptMessage(targetKey, message);
            socket.emit("secretMessage", {
              from: username,
              to: targetUsername,
              encrypted,
            });
            console.log(`(you -> ${targetUsername}): 🔒 ${message}`);
          }
        } else {
          // normal public message
          socket.emit("message", { username, message });
        }
      }
      rl.prompt();
    });
  });
});

// inisialisasi key user lain
socket.on("init", (keys) => {
  keys.forEach(([user, key]) => users.set(user, key));
  console.log(`\nThere are currently ${users.size} users in the chat`);
  rl.prompt();
});

// user baru join
socket.on("newUser", (data) => {
  const { username, publicKey } = data;
  users.set(username, publicKey);
  console.log(`${username} joined the chat`);
  rl.prompt();
});

// pesan publik biasa
socket.on("message", (data) => {
  const { username: senderUsername, message: senderMessage } = data;
  if (senderUsername !== username) {
    console.log(`${senderUsername}: ${senderMessage}`);
  }
  rl.prompt();
});

// pesan rahasia
socket.on("secretMessage", (data) => {
  const { from, to, encrypted } = data;
  if (to === username) {
    try {
      const decrypted = decryptMessage(privateKeyPem, encrypted);
      console.log(`🔒 Secret from ${from}: ${decrypted}`);
    } catch (err) {
      console.log(`Failed to decrypt secret message from ${from}`);
    }
  }
  rl.prompt();
});

// disconnect
socket.on("disconnect", () => {
  console.log("Server disconnected, Exiting...");
  rl.close();
  process.exit(0);
});

// ctrl+c
rl.on("SIGINT", () => {
  console.log("\nExiting...");
  socket.disconnect();
  rl.close();
  process.exit(0);
});
