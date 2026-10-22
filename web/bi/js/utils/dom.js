export function el(tag, { className = "", text = null, attrs = {}, children = [] } = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
  children.forEach((child) => node.append(child));
  return node;
}

export function svg(markup) {
  const wrapper = document.createElement("span");
  wrapper.innerHTML = markup;
  return wrapper.firstElementChild;
}
