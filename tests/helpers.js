// Starts the app on a free port and returns its address
const startServer = (app) =>
  new Promise((resolve) => {
    const server = app.listen(0, () => {
      resolve({
        url: `http://localhost:${server.address().port}`,
        close: () =>
          new Promise((done) => {
            server.closeAllConnections();
            server.close(done);
          }),
      });
    });
  });

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

// Replaces fetch for the outside world (Ollama, Claude, ChatGPT). Calls to the
// test server itself still go through. Returns a function that undoes it
const stubFetch = (handler) => {
  const realFetch = global.fetch;

  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://localhost")) {
      return realFetch(url, options);
    }
    return handler(String(url), options);
  };

  return () => {
    global.fetch = realFetch;
  };
};

const postJson = (url, body) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

module.exports = { startServer, jsonResponse, stubFetch, postJson };
