import { invoke } from "@tauri-apps/api/core"
import { listen } from "@tauri-apps/api/event"

class _BloomRuntime {
  constructor() {
    this.panels = new Map();

    this.setupCommands();
  }

  setupCommands() {
    listen("bloom://command", (tauriEvent) => {
      const command = tauriEvent.payload;

      if (command.command.startsWith("bloom://")) {
        this.handleBloomCommands(command);
      } else {
        this.panels.get(command.dest).invoke(command.command, command.data);
      }
    })
  }

  handleBloomCommands(command) {
    switch (command.command) {
      case "bloom://client/send_existing_panels":
        this.sendExistingPanels();
        break;

    }
  }

  sendExistingPanels() {
    let panels = [];

    for (const [id, panel] of this.panels) {
      panels.push({ id, type: panel.type })
    }

    this.emitEvent("bloom://ui/existing_panels", "RUNTIME", panels);
  }

  emitEvent(event, source, data) {
    invoke("emit_event", {
      "event": {
        event, source, data
      }
    })
  }

  registerPanel(panel) {
    this.panels.set(panel.id, panel);

    this.emitEvent("bloom://ui/panel_created", "RUNTIME", {
      id: panel.id,
      type: panel.type
    })
  }
}

export const BloomRuntime = new _BloomRuntime();

