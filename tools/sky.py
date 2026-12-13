"""Bake the panoramic sunset once. Angles run from -pi to pi, elevation +0.68 to -0.08."""
from PIL import Image
import numpy as np
from scipy.ndimage import map_coordinates
np.random.seed(33)
w,h=8192,1024
y,x=np.mgrid[0:h,0:w].astype('f')
x=(x/w-.5)*2*np.pi
y=.68-y/h*.76
sun=1.175
dx = np.sin((x-sun)*.5)*2
def sat(v):return v.clip(0,1)
def noise(u,v,n,m):
    grid=np.random.randn(m,n).astype('f')
    return map_coordinates(grid,[v*m,u*n],order=3,mode='grid-wrap')
def fbm(u,v,n,m,layers=8,rough=.52):
    return sum(noise(u,v,n*2**i,m*2**i)*rough**i for i in range(layers))
u=x/(2*np.pi)
v=np.log(.1+np.maximum(y,0))*.175
def ramp(t,keys):
    return np.stack([np.interp(t,[i[0] for i in keys],[i[1][j] for i in keys]).astype('f') for j in range(3)],-1)
sky=ramp(y,[(0,(251,143,79)),(.04,(241,121,86)),(.092,(204,99,99)),(.165,(121,81,112)),(.28,(55,57,91)),(.47,(20,30,57)),(.68,(9,14,31))])
dist=np.hypot(dx,y-.049)
def add(c,a):return a[:,:,None]*np.array(c,dtype='f')
sky+=add([41,73,34],np.exp(-dist*4.3))+add([25,55,66],np.exp(-dist*17))
sky-=add([65,54,38],sat(abs(dx)*.8)*np.exp(-np.maximum(y,0)*6))
# Wind-stretched high cirrus, with fine turbulence at the boundary
warp=fbm(u,v,11,7,5,.54)
field=fbm(u+.002*warp,v+.008*warp,14,23,8,.6)
cover=sat((field-.13)*.63)*sat((y-.028)*21)*sat((.61-y)*3)
light=sat((field-np.roll(field,-6,axis=0))*.5+.28)
cloud=ramp(y,[(0,(245,134,76)),(.08,(196,85,76)),(.165,(86,57,88)),(.27,(38,40,70)),(.62,(9,17,35))])
cloud+=add([86,52,30],light*np.exp(-y*3))+add([70,33,8],np.exp(-dist*5))
sky+=(cloud-sky)*cover[...,None]*.89
low=fbm(u,v+.003*warp,26,76,6,.54)
sky-=add([63,52,42],sat(low*.63-.28)*sat((.145-y)*15)*sat((y-.01)*65)*(1-.92*np.exp(-dist*9)))
sky+=add([100,85,50],np.exp(-dist*47))+add([42,21,5],np.exp(-abs(y-.054)*70-abs(dx)*6))
sky+=add([255,255,245],sat((.019-dist)*1700))
# Sky glow through layers of distant ridges
for i,(base,amp,col) in enumerate([(.037,.028,[112,72,89]),(.023,.021,[69,53,74]),(.012,.012,[41,37,54]),(.004,.005,[23,24,34])]):
    a=fbm(u[:1],v[:1]*0,21+i*9,1,9,.53)
    ridge=(base+amp*a*.61)*(.38+.62*sat(abs(dx[:1])*6))
    tint=add([140,73,24],np.exp(-abs(dx)*6)*(1-i*.18))+add([36,17,14],np.exp(-np.maximum(ridge-y,0)*65))
    sky+=(np.array(col)+tint-sky)*sat((ridge-y)*2800)[...,None]
sky+=np.random.randn(h,w,1)*1.22
Image.fromarray(sky.clip(0,255).astype('uint8')).save('src/dusk.webp',quality=92,method=5)
