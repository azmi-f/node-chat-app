// server.js
const http = require("http");
const socketIo = require("socket.io");

const server = http.createServer();
const io = socketIo(server, { cors: { origin: "*" } });

// simpan public keys: username -> publicKey
const users = new Map();

io.on("connection", (socket) => {
  console.log(`Client ${socket.id} connected`);

  // user register public key
  socket.on("registerPublicKey", (data) => {
    const { username, publicKey } = data;
    socket.username = username;

    // simpan key user
    users.set(username, publicKey);

    // kirim semua key yang sudah ada ke client baru
    socket.emit("init", Array.from(users.entries()));

    // broadcast user baru ke semua client lain
    socket.broadcast.emit("newUser", { username, publicKey });

    console.log(`User ${username} registered with public key`);
  });

  // broadcast pesan publik
  socket.on("message", (data) => {
    io.emit("message", data);
  });

  // kirim pesan rahasia hanya ke target
  socket.on("secretMessage", (data) => {
    const { from, to, encrypted } = data;
    for (let [id, client] of io.of("/").sockets) {
      if (client.username === to) {
        client.emit("secretMessage", { from, to, encrypted });
        break;
      }
    }
  });

  socket.on("disconnect", () => {
    console.log(`Client ${socket.id} (${socket.username || "unknown"}) disconnected`);
    if (socket.username) {
      users.delete(socket.username);
    }
  });
});

const port = 3000;
server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
