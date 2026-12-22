import panels.index as Panels


def handle_existing_panels(bloom_app, panels):
    for panel in panels:
        handle_panel_create(bloom_app, panel["id"], panel["type"])


def handle_panel_create(bloom_app, id, type):
    match type:
        case "inspector":
            bloom_app.panels[id] = Panels.Inspector(bloom_app, id)

        case "viewer":
            bloom_app.panels[id] = Panels.Viewer(bloom_app, id)
