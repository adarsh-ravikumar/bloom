import gen.index as BloomGen


class Inspector(BloomGen.Inspector):
    def on_create(self):
        self.set_defaults({
            "brightness": 50.0,
            "contrast": 80.0,
            "saturation": 20.0
        })

    def brightness_slider_change(self, e):
        value = e["value"]
        brightness = (value - 50) / 50 * 255
        self.bloom.app.change_brightness(brightness)

    def update_values(self, e):
        self.bloom.app.brightness = (e["brightness"] - 50) / 50 * 255
        self.bloom.app.contrast = e["contrast"] / 50.0
        self.bloom.app.saturation = e["saturation"] / 50.0

        self.bloom.app.update()

        image = self.bloom.app.get_image_base64()

        if self.bloom.app.viewer:
            self.bloom.app.viewer.update_image({"image": image})

    def contrast_slider_change(self, e):
        value = e["value"]
        contrast = value / 50.0
        self.bloom.app.change_contrast(contrast)

    def saturation_slider_change(self, e):
        value = e["value"]
        saturation = value / 50.0
        self.bloom.app.change_saturation(saturation)
