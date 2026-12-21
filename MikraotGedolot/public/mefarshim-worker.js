// Each request is a local catalog, book index, or small edition slice.
self.onmessage = async ({ data: { id, key } }) => {
  try {
    if (!/^[\w-]+$/.test(key)) throw Error("Invalid key");
    const source = await fetch("mefarshim/" + key + ".bin", {
      mode: "same-origin",
      redirect: "error",
    });
    if (!source.ok) throw Error("Missing " + key);
    const stream = source.body;
    const value = await new Response(
      stream.pipeThrough(new DecompressionStream("gzip")),
    ).json();
    self.postMessage({ id, value });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
