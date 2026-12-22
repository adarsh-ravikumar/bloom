import gen.index as BloomGen


class Viewer(BloomGen.Viewer):
    def on_create(self):
        image = self.bloom.app.get_image_base64()

        self.update_image({"image": image})

        self.bloom.app.viewer = self
