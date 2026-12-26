"""hoja de control sacada del MP4 final + lectura del QR. uso: revisar.py archivo.mp4 salida.jpg [ancho]"""
import sys,cv2,numpy as np
f,o=sys.argv[1:3]; W=int(sys.argv[3]) if len(sys.argv)>3 else 240
c=cv2.VideoCapture(f); n=int(c.get(7)); K=16; I=[]; qr=''; prev=None
for k in range(K):
    c.set(1,int((k+.5)*n/K)); ok,im=c.read()
    if not ok: print('cuadro ilegible',k); continue
    if k>=K-2 and not qr: qr=cv2.QRCodeDetector().detectAndDecode(im)[0]
    I.append(cv2.resize(im,(W,im.shape[0]*W//im.shape[1]),interpolation=cv2.INTER_AREA))
S=np.vstack([np.hstack(I[i:i+8]) for i in (0,8)]); cv2.imwrite(o,S,[1,88]); print(f.split('/')[-1],'QR:',qr or '-')
