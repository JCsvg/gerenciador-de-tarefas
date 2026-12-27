let timer = 0;
/** Faixa com "Desfazer" por 10 segundos. */
export function offerUndo(message: string, undo: () => unknown) {
  let bar = document.querySelector<HTMLElement>("#undo");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "undo";
    bar.setAttribute("role", "status");
    document.body.append(bar);
  }
  const box = bar;
  const text = document.createElement("span");
  const button = document.createElement("button");
  text.textContent = message;
  button.type = "button";
  button.textContent = "Desfazer";
  button.onclick = () => {
    box.hidden = true;
    void undo();
  };
  box.replaceChildren(text, button);
  box.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(() => (box.hidden = true), 10000);
}
