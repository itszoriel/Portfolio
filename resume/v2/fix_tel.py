import sys
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject, TextStringObject
for p in sys.argv[1:]:
    r = PdfReader(p); w = PdfWriter(clone_from=r); n = 0
    for page in w.pages:
        for a in page.get('/Annots', []):
            a = a.get_object(); act = a.get('/A')
            if act and str(act.get('/URI', '')) == 'about:blank':
                act.get_object()[NameObject('/URI')] = TextStringObject('tel:+639511378115'); n += 1
    w.write(p); print(p, 'fixed', n)
