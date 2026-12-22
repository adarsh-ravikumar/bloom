from bloomsdk.panel import BloomPanel


class Inspector(BloomPanel):
    # COMMANDS
    def set_defaults(self, data):
        self.bloom.connection.send_command(
            "setDefaults", self.runtime_id, data)

    # EVENTS
    def brightness_slider_change(self, data):
        raise NotImplementedError()

    def contrast_slider_change(self, data):
        raise NotImplementedError()

    def saturation_slider_change(self, data):
        raise NotImplementedError()

    def update_values(self, data):
        raise NotImplementedError()

    def dispatch_event(self, event, data):
        if event == "brightness_slider_change":
            self.brightness_slider_change(data)

        if event == "contrast_slider_change":
            self.contrast_slider_change(data)

        if event == "saturation_slider_change":
            self.saturation_slider_change(data)

        if event == "update_values":
            self.update_values(data)
