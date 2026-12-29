/** Puts a same-origin PNG on the clipboard, ready to paste into a chat. */
export async function copyPng(url: string) {
  // The pending blob goes straight in: Safari refuses a clipboard write that
  // starts after an await.
  const png = fetch(url).then((response) => {
    if (!response.ok) throw new Error("Image not available");
    return response.blob();
  });
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}
