function greet(name: string): string {
  return `Hello, ${name}! This text comes from TypeScript.`;
}

const message = document.querySelector<HTMLParagraphElement>("#message");

if (message) {
  message.textContent = greet("visitor");
}
