import os
from PIL import Image

def crop_assets():
    src_path = '/Users/dara/.gemini/antigravity-ide/brain/227f629d-abda-488e-a83a-eb0f7435410c/media__1787466783817.jpg'
    dest_dir = '/Users/dara/.gemini/antigravity/scratch/huntscape/public/branding'
    
    os.makedirs(dest_dir, exist_ok=True)
    
    img = Image.open(src_path)
    # The composite mockup image size is 1000x667.
    # Left mockup (landing page) is approximately 575x380.
    
    # 1. Crop Logo Icon (from the landing page navbar)
    # Navbar logo icon is located at around x: 28, y: 22, width: 24, height: 24
    # Let's crop a slightly wider region to capture it cleanly
    logo_icon = img.crop((20, 15, 54, 49))
    logo_icon.save(os.path.join(dest_dir, 'logo_icon.png'))
    
    # 2. Crop Full Logo Brand (Icon + HUNTSCAPE wordmark)
    logo_brand = img.crop((20, 15, 150, 49))
    logo_brand.save(os.path.join(dest_dir, 'logo_brand.png'))
    
    # 3. Crop Hero Illustration (the detective with map, circular neon rings, etc.)
    # In the mockup, the hero illustration is on the right side of the landing page screen
    # It starts around x: 280, y: 35 and goes to x: 560, y: 265
    hero_illustration = img.crop((280, 35, 560, 265))
    hero_illustration.save(os.path.join(dest_dir, 'hero_illustration.png'))
    
    print("Assets cropped successfully!")

if __name__ == '__main__':
    crop_assets()
