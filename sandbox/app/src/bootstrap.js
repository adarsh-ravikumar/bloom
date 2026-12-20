import Todo from "./widgets/todo.js";
import Inspector from "./panels/inspector.js";

// bootstrap for testing purposes 
export function bootstrap() {
  // const b = new Todo();
  // b.build();
  //
  const i = new Inspector();
  i.build();

  // document.querySelector("#app").appendChild(b.root);
  document.querySelector("#app").appendChild(i.root);
}

bootstrap();

