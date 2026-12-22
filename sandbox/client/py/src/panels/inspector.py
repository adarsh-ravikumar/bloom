import gen.index as BloomGen


class Inspector(BloomGen.Inspector):
    def brightness_slider_change(self, e):
        value = e["value"]
        brightness = (value - 50) / 50 * 255
        self.bloom.app.change_brightness(brightness)

    def contrast_slider_change(self, e):
        value = e["value"]
        contrast = value / 50.0
        self.bloom.app.change_contrast(contrast)

    def saturation_slider_change(self, e):
        value = e["value"]
        saturation = value / 50.0
        self.bloom.app.change_saturation(saturation)
