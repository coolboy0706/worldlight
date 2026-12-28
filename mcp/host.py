#!/usr/bin/python3
"""Chrome native messaging ↔ one local, private Unix socket. No network listener."""
import json, os, socket, struct, sys, select, uuid, fcntl
from pathlib import Path

base = Path(__file__).resolve().parent
sock = base/'book.sock'
os.umask(0o077)

def send(obj):
    data=json.dumps(obj,ensure_ascii=False).encode()
    sys.stdout.buffer.write(struct.pack('=I',len(data))+data)
    sys.stdout.buffer.flush()

def receive():
    head=sys.stdin.buffer.read(4)
    if len(head)!=4: raise EOFError
    size=struct.unpack('=I',head)[0]
    if not 0<size<=1048576: raise ValueError
    return json.loads(sys.stdin.buffer.read(size))

def main():
    if len(sys.argv)<2 or sys.argv[1].rstrip('/') != (base/'origin').read_text().strip().rstrip('/'):return
    lock=open(base/'book.lock','a')
    try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    except BlockingIOError:return
    sock.unlink(missing_ok=True)
    with socket.socket(socket.AF_UNIX,socket.SOCK_STREAM) as listener:
        listener.bind(str(sock));listener.listen(8)
        send({'ready':True})
        try:
            while True:
                pending=select.select([listener,sys.stdin.buffer],[],[])[0]
                if sys.stdin.buffer in pending:break
                conn,_=listener.accept()
                with conn:
                    conn.settimeout(4)
                    try:
                        data=json.loads(conn.makefile('rb').readline(12000))
                        if not isinstance(data,dict) or data.get('name') not in ('stats','list_words','add_word'):continue
                        token=uuid.uuid4().hex
                        send({'id':token,'name':data['name'],'args':data.get('args',{})})
                        if not select.select([sys.stdin.buffer],[],[],10)[0]:break
                        reply=receive()
                        if reply.get('id')!=token:break
                        conn.sendall(json.dumps(reply,ensure_ascii=False).encode()+b'\n')
                    except (OSError,ValueError):continue
        finally:sock.unlink(missing_ok=True)
if __name__=='__main__':
    try:main()
    except (EOFError,BrokenPipeError):pass
