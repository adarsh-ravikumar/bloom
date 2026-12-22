import cv2
import base64
import numpy as np


class ImageEditor:
    def __init__(self, image_path, window_name="Image Editor"):
        self.original = cv2.imread(image_path)

        if self.original is None:
            raise ValueError(f"Could not load image: {image_path}")

        self.window_name = window_name

        # Current adjustment values
        self.brightness = 0
        self.contrast = 1.0
        self.saturation = 1.0

        # Current edited image
        self.current = self.original.copy()

        self.viewer = None

        cv2.namedWindow(self.window_name, cv2.WINDOW_NORMAL)
        self.update()

    def update(self):
        """Recompute the image using current adjustment values."""

        # Brightness and contrast
        result = cv2.convertScaleAbs(
            self.original,
            alpha=self.contrast,
            beta=self.brightness
        )

        # Saturation adjustment in HSV space
        hsv = cv2.cvtColor(result, cv2.COLOR_BGR2HSV)
        hsv = hsv.astype(np.float32)

        hsv[:, :, 1] *= self.saturation
        hsv[:, :, 1] = np.clip(hsv[:, :, 1], 0, 255)

        result = cv2.cvtColor(
            hsv.astype(np.uint8),
            cv2.COLOR_HSV2BGR
        )

        self.current = result

        # cv2.imshow(self.window_name, self.current)

    def change_brightness(self, value):
        """Set brightness (-255 to 255)."""
        self.brightness = value
        self.update()

    def change_contrast(self, value):
        """Set contrast (1.0 = unchanged)."""
        self.contrast = value
        self.update()

    def change_saturation(self, value):
        """Set saturation (1.0 = unchanged)."""
        self.saturation = value
        self.update()

    def reset(self):
        """Reset all adjustments."""
        self.brightness = 0
        self.contrast = 1.0
        self.saturation = 1.0
        self.update()

    def get_image_base64(self):
        success, encoded = cv2.imencode(".jpg", self.current)

        if not success:
            raise RuntimeError("Image encoding failed")

        return base64.b64encode(encoded).decode("ascii")

    def main_loop(self):
        # key = cv2.waitKey(10) & 0xFF
        #
        # if key == ord("q") or key == 27:
        #     return True
        #
        return False

    def on_quit(self):
        print("Quitting Editor", flush=True)
        # cv2.destroyAllWindows()
