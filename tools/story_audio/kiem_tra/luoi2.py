import sys
from PIL import Image,ImageDraw,ImageFont
sp,cap,ds,out=sys.argv[1:5]; f=open(sp+"/"+ds).read().split(); C=5;W=380;H=233
for k in range(0,len(f),30):
    g=f[k:k+30]; im=Image.new("RGB",(W*C,H*-(-len(g)//C)),"white"); d=ImageDraw.Draw(im)
    for i,x in enumerate(g):
        a,b=i%C*W,i//C*H; im.paste(Image.open("tools/comics/raw/hsk%s/%s.png"%(cap,x)).convert("RGB").resize((376,215)),(a,b+18)); d.text((a+4,b+2),x,fill="black",font=ImageFont.truetype("arial.ttf",14))
    im.save("%s/%s_%d.jpg"%(sp,out,k//30),quality=85)
