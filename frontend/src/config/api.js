const API_BASE =
  process.env.REACT_APP_API_URL ||
  ("http:" + "//localhost:5051");

const WS_BASE = API_BASE.replace(/^http/, "ws");

export { API_BASE, WS_BASE };
