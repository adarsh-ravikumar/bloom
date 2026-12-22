from bloomsdk.panel import BloomPanel


class Viewer(BloomPanel):
    def update_image(self, data):
        self.bloom.connection.send_command(
            "updateImage", self.runtime_id, data)
