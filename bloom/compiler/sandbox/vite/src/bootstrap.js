import Todo from "./widgets/todo.js"

// bootstrap for testing purposes 
export function bootstrap() {
  const b = new Todo();
  b.build();

  document.querySelector("#app").appendChild(b.root);
}

bootstrap();

