import socket
import struct
import json
import threading
import queue


class SocketClient:
    def __init__(self, host, port, event_queue):
        self.sock = socket.create_connection((host, port))
        self.event_queue = event_queue
        self.send_lock = threading.Lock()
        self.running = True

        print("Established Connection", flush=True)

        self._handshake()

        self.thread = threading.Thread(
            target=self._receive_loop,
            daemon=True
        )
        self.thread.start()

    def _handshake(self):
        version = bytes([0, 1, 0])
        client_id = b"ASLDASDA"
        app_name = "my-app".encode("UTF-8")
        app_name = app_name.ljust(32, b"\0")[:32]
        padding = b"\0"

        connection_packet = version + client_id + app_name + padding

        print("Sending client information", flush=True)
        self.sock.sendall(connection_packet)

    def _recv_exact(self, length):
        """Read exactly length bytes from the socket."""

        data = bytearray()

        while len(data) < length:
            chunk = self.sock.recv(length - len(data))

            if not chunk:
                raise ConnectionError("Server disconnected")

            data.extend(chunk)

        return bytes(data)

    def send_command(self, command, data=None):
        packet = {
            "command": command,
            "data": data or {}
        }

        data = json.dumps(packet).encode("utf-8")
        header = struct.pack("!I", len(data))

        with self.send_lock:
            self.sock.sendall(header + data)

    def _receive_loop(self):
        try:
            while self.running:
                # Read packet length
                header = self._recv_exact(4)
                msg_len = struct.unpack("!I", header)[0]

                print(f"Receiving size of packet: {msg_len}", flush=True)

                # Read packet
                packet = self._recv_exact(msg_len)
                packet_data = json.loads(packet)

                event = packet_data["event"]
                data = packet_data.get("data", {})

                print(event, data)
                print(f"Received event: {event}", flush=True)

                if event == "button_pressed":
                    self.send_command("increment")

                elif event in ("brightness_slider_change", "saturation_slider_change", "contrast_slider_change"):
                    self.event_queue.put({
                        "event": event,
                        "value": data["value"]
                    })

        except (ConnectionError, OSError) as e:
            if self.running:
                print(f"Socket error: {e}", flush=True)

        except Exception as e:
            print(f"Receive loop error: {e}", flush=True)

        finally:
            self.running = False

    def close(self):
        self.running = False

        try:
            self.sock.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass

        self.sock.close()
