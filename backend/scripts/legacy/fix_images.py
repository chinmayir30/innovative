import json
import os
import re

JSON_PATH = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics/backend/rfnmcOG copy.json"

def clean_images(data):
    if isinstance(data, list):
        for item in data:
            clean_images(item)
    elif isinstance(data, dict):
        # Fix category images
        name = data.get('name')
        if name == "AMPLIFIER Products":
            data['image'] = "Amplifiers/Solid State High Power Module Amplifie_no_bg.png"
        elif name == "FILTER Products":
            data['image'] = "Filter-Group-Product-Image_no_bg.png"
        elif name == "Waveguide Components":
            data['image'] = "waveguide_components/image_1259156360_0.jpg"
        elif name == "Switches":
            data['image'] = "image_757597627_0.jpg"
        elif name == "Isolators and Circulators":
            data['image'] = "RF.png"

        # General PDF fix
        image = data.get('image', '')
        if isinstance(image, str) and image.endswith('.pdf'):
            data['image'] = "RF.png"
        
        # Recurse
        for key, value in data.items():
            if key != 'image': # avoid re-processing same field
                clean_images(value)

def main():
    with open(JSON_PATH, 'r') as f:
        data = json.load(f)
    
    clean_images(data)
    
    with open(JSON_PATH, 'w') as f:
        json.dump(data, f, indent=2)
    print("Cleaned up images in JSON.")

if __name__ == "__main__":
    main()
