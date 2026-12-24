import json,sys,os,re
from PIL import Image,ImageDraw,ImageFont
cap,a,b,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
R="tools/comics/raw/hsk"+cap
fs=[]
for u in range(a,b+1):
    l=[f for f in os.listdir(R) if re.fullmatch(r"%s-%d_p\d+\.png"%(cap,u),f)]
    fs+=sorted(l,key=lambda f:int(re.search(r"p(\d+)",f)[1]))
W,H,C=380,215,5
n=0
P=30
for k in range(0,len(fs),P):
    g=fs[k:k+P]; rows=-(-len(g)//C)
    im=Image.new("RGB",(W*C,(H+18)*rows),"white"); d=ImageDraw.Draw(im)
    for i,f in enumerate(g):
        x,y=i%C*W,i//C*(H+18)
        im.paste(Image.open(R+"/"+f).convert("RGB").resize((W-4,H)),(x,y+18)); d.text((x+4,y+3),f[:-4],fill="black",font=ImageFont.truetype("arial.ttf",14))
    im.save("%s_%02d.jpg"%(out,n),quality=85); n+=1
print(len(fs),n)
