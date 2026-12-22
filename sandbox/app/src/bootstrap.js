import Inspector from "./panels/inspector.js";
import Viewer from "./panels/viewer.js";

// bootstrap for testing purposes 
export function bootstrap() {
  // const b = new Todo();
  // b.build();
  //
  const i = new Inspector();
  i.build();

  const v = new Viewer();
  v.build();

  // document.querySelector("#app").appendChild(b.root);
  document.querySelector("#app").appendChild(i.root);
  document.querySelector("#app").appendChild(v.root);
}

bootstrap();

