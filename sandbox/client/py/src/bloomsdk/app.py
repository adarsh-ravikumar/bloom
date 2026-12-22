import signal
import socket
import threading
import struct
import json
import queue
import os

from gen.create import handle_panel_create, handle_existing_panels


class BloomConnection:
    def __init__(self, host, port, event_queue):
        self.sock = socket.create_connection((host, port))
        self.event_queue = event_queue
        self.send_lock = threading.Lock()
        self.running = True

        print("[PRODUCER] Queue ID:", id(self.event_queue), flush=True)

        print("Established Connection", flush=True)

        self._handshake()

        self.send_command("bloom://client/send_existing_panels", "RUNTIME", {})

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

    def send_command(self, command, dest, data=None):
        packet = {
            "command": command,
            "dest": dest,
            "data": data or {}
        }

        data = json.dumps(packet).encode("utf-8")
        header = struct.pack("!I", len(data))

        with self.send_lock:
            self.sock.sendall(header + data)

    def _receive_loop(self):
        try:
            while self.running:
                header = self._recv_exact(4)
                msg_len = struct.unpack("!I", header)[0]

                packet = self._recv_exact(msg_len)
                packet_data = json.loads(packet)

                print(f"[PID:{os.getpid()}] Received event: {
                      packet_data['event']}", flush=True)

                self.event_queue.put(packet_data)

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


class BloomApp:
    def __init__(self, app, handle_panel_create, handle_existing_panels, slave_main_loop, slave_on_quit):
        self.app = app
        self.connection = None
        self.event_queue = queue.Queue()
        self.handle_panel_create = handle_panel_create
        self.handle_existing_panels = handle_existing_panels
        self.panels = {}

        print("[APP] Queue ID:", id(self.event_queue), flush=True)

        self.slave_main_loop = slave_main_loop
        self.slave_on_quit = slave_on_quit

    def start(self):
        signal.signal(signal.SIGINT, lambda signum,
                      frame: self.shutdown("sigint"))
        signal.signal(signal.SIGTERM, lambda signum,
                      frame: self.shutdown("sigterm"))
        try:
            while True:
                self.process_events()

                if self.slave_main_loop():
                    print("[APP] slave_main_loop requested exit")
                    break
        except Exception as e:
            print(f"exception: {e}", flush=True)
        finally:
            self.shutdown("editor quit")

    def shutdown(self, reason):
        print(f"recvd {reason}", flush=True)

        self.connection.close()
        self.slave_on_quit()
        raise SystemExit(0)

    def process_events(self):
        while True:
            try:
                event = self.event_queue.get_nowait()

            except queue.Empty:
                break

            print(f"[QUEUE] Consumer: {event}", flush=True)

            event_type: str = event.get("event")
            source = event.get("source")
            data = event.get("data")

            print(event_type, source, data)

            if event_type == None:
                print("Expected event type")
                continue

            if source == None:
                print("Expected source")
                continue

            if data == None:
                print("Expected data")
                continue

            if event_type.startswith("bloom://"):
                print(f"recvd bloom:// event: {event_type}", flush=True)
                self.dispatch_bloom_event(event_type, source, data)

            if panel := self.panels.get(source):
                panel.dispatch_event(event_type, data)

    def dispatch_bloom_event(self, event_type, source, data):
        match event_type:
            case "bloom://ui/panel_created":
                self.handle_panel_create(
                    self, data["id"], data["type"])

            case "bloom://ui/existing_panels":
                print("Existing panels: \n", data, flush=True)
                self.handle_existing_panels(
                    self, data
                )


def create_bloom_app(app, main_loop, on_quit, host, port):
    bloom_app = BloomApp(app, handle_panel_create,
                         handle_existing_panels, main_loop, on_quit)
    bloom_app.connection = BloomConnection(host, port, bloom_app.event_queue)

    return bloom_app
