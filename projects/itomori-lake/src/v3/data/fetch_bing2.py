import sys, json
sys.path.insert(0,'/workspace/output/itomori/v3/data')
from fetch_bing import tile_xy, mosaic, OUT
z=int(sys.argv[1]); lat_s=float(sys.argv[2]); lat_n=float(sys.argv[3]); lon_w=float(sys.argv[4]); lon_e=float(sys.argv[5])
x0,_=tile_xy(lat_n,lon_w,z); x1,_=tile_xy(lat_n,lon_e,z)
_,y0=tile_xy(lat_s,lon_w,z); _,y1=tile_xy(lat_n,lon_w,z)
x0,x1=min(x0,x1),max(x0,x1); y0,y1=min(y0,y1),max(y0,y1)
print(f"z{z} x {x0}..{x1} y {y0}..{y1} = {(x1-x0+1)*(y1-y0+1)} tiles")
meta=mosaic(z,x0,x1,y0,y1,f"{OUT}/mosaic_z{z}_{int(lat_s*100)}_{int(lon_w*100)}.jpg")
json.dump(meta,open(f"{OUT}/mosaic_z{z}_{int(lat_s*100)}_{int(lon_w*100)}.json","w"))
