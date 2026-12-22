use std::{io::Write, net::TcpStream};

use bloom_api::{
    ClientChannel, ClientEvent, EventChannel, Packet, state::global_state,
};
use crossbeam_channel::{Receiver, select};

pub fn handle_outbound_terminal(
    stream: &mut TcpStream,
    disconnect_rx: Receiver<()>,
    event_channel: &EventChannel,
) {
    loop {
        select! {
            recv(disconnect_rx) -> _ => {
                println!("[OUTBOUND] Connection terminated");
                break;
            }

            recv(event_channel.rx()) -> msg => {
                match msg {
                    Ok(event) => {
                        let bytes = event.to_bytes().unwrap();
                        let len = bytes.len() as u32;

                        if stream.write_all(&len.to_be_bytes()).is_err() {
                            break;
                        }

                        if stream.write_all(&bytes).is_err() {
                            break;
                        }
                    }

                    Err(_) => {
                        global_state().terminate_app();
                        break;
                    }
                }
            }
        }
    }
}
