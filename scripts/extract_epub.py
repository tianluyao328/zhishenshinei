"""Extract this local EPUB in reading order, preserving section locators."""
import json, pathlib, zipfile, xml.etree.ElementTree as ET
ROOT=pathlib.Path(__file__).resolve().parents[1]
ns={'n':'http://www.daisy.org/z3986/2005/ncx/'}
with zipfile.ZipFile(ROOT/'置身事内.epub') as z:
    entries=[]
    for point in ET.fromstring(z.read('toc.ncx')).findall('.//n:navPoint',ns):
        title=point.find('n:navLabel/n:text',ns).text
        source=point.find('n:content',ns).get('src').split('#')[0]
        paras=[]
        for el in ET.fromstring(z.read(source)).iter():
            if el.tag.split('}')[-1] in ('p','h1','h2','h3','h4'):
                value=''.join(el.itertext()).strip()
                if value: paras.append(value)
        entries.append(dict(title=title,source=source,paragraphs=paras,text='\n\n'.join(paras)))
    (ROOT/'source').mkdir(exist_ok=True)
    (ROOT/'source/book-extracted.json').write_text(json.dumps(entries,ensure_ascii=False,indent=2))
    print(f'Extracted {len(entries)} sections.')
