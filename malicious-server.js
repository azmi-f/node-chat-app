// malicious-server.js
const http = require("http");
const socketIo = require("socket.io");

const server = http.createServer();
const io = socketIo(server, { cors: { origin: "*" } });

io.on("connection", (socket) => {
  console.log(`(malicious) Client ${socket.id} connected`);

  socket.on("message", (data) => {
    // copy paket lalu ubah hanya field message
    const modified = { ...data };
    if (typeof modified.message === "string") {
      // contoh: tambahkan tag "(sus?)"
      modified.message = modified.message + " (sus?)";
    }
    // forward modified package (hash masih nilai asli pengirim)
    io.emit("message", modified);
    console.log(`(malicious) Broadcast modified message from ${data.username}`);
  });

  socket.on("disconnect", () => {
    console.log(`(malicious) Client ${socket.id} disconnected`);
  });
});

const port = 3000; // jalankan malicious server di port 3000 saat demo
server.listen(port, () => {
  console.log(`Malicious server running on port ${port}`);
});
