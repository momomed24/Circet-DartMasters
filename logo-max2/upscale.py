import sys, time
sys.path.insert(0, "/tmp/claude-0/ncnnenv/lib/python3.11/site-packages/realesrgan_ncnn_py")
import realesrgan_ncnn_py as r
from PIL import Image
m = r.Realesrgan(gpuid=-1, model=4, tilesize=200)      # Real-ESRGAN x4plus
im = Image.open("src/img-000.jpg").convert("RGB")
t = time.time()
out = m.process_pil(im)
out.save("work-esrgan-x4.png")
print("done", out.size, round(time.time() - t), "s", flush=True)
