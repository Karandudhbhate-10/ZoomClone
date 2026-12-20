// Automatically use the local backend when running on localhost,
// or override via REACT_APP_SERVER_URL in .env.
const isLocalhost =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

const server =
  process.env.REACT_APP_SERVER_URL ||
  (isLocalhost
    ? "http://localhost:8000"
    : "https://apnacollegebackend.onrender.com");

export default server;
