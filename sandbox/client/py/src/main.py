import cv2
import queue

from bloomsdk.app import create_bloom_app

# Import your classes
from image import ImageEditor


def main():
    editor = ImageEditor("image.jpg")
    bloom_app = create_bloom_app(
        editor,
        editor.main_loop,
        editor.on_quit,
        "127.0.0.1",
        31415,
    )

    bloom_app.start()


if __name__ == "__main__":
    main()
