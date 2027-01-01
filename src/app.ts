interface HelloResponse {
  message: string;
  time: string;
}

async function showGreeting(element: HTMLParagraphElement): Promise<void> {
  try {
    const response = await fetch("/api/hello.php");
    if (!response.ok) {
      throw new Error(`Server answered ${response.status}`);
    }
    const data = (await response.json()) as HelloResponse;
    element.textContent = `${data.message} Server time: ${data.time}`;
  } catch (error) {
    console.error(error);
    element.textContent = "Could not reach the PHP server.";
  }
}

const message = document.querySelector<HTMLParagraphElement>("#message");

if (message) {
  void showGreeting(message);
}
