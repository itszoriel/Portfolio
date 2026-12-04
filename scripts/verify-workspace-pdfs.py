"""Run after node --test tests/workspace.test.mjs. Real PDF extraction and rendering."""
from pathlib import Path
import zipfile
import pymupdf

root = Path('output/workspace-tests')
for path in sorted(root.glob('*.pdf')):
    doc = pymupdf.open(path)
    text = '\n'.join(page.get_text() for page in doc)
    assert 'Owner edited preview marker.' in text or 'Extended but factual' in text, path
    assert 'IT Support Assistant - Cisco Department' in text, path
    assert 'June 4' in text and '2025' in text, path
    assert 'Not verified' not in text and 'Fourth-year student' not in text, path
    photos = sum(len(page.get_images()) for page in doc)
    assert (photos > 0) == ('photo' in path.stem), (path, photos)
    for index, page in enumerate(doc):
        if index == 0:
            assert page.get_links(), (path, 'clickable links missing')
        for block in page.get_text('dict')['blocks']:
            for line in block.get('lines', []):
                for span in line['spans']:
                    assert span['color'] == 0, (path, span['text'], span['color'])
                    x0,y0,x1,y1 = span['bbox']
                    assert x0 >= 40 and x1 <= page.rect.width - 35, (path, span['text'], span['bbox'])
                    assert y0 >= 35 and y1 <= page.rect.height - 12, (path, span['text'], span['bbox'])
        page.get_pixmap(matrix=pymupdf.Matrix(1,1)).save(root / f'{path.stem}-{index+1}.png')
    print(f'{path.name}: {len(doc)} pages, {photos} photo images, black selectable text, verified bounds and clickable links')
with zipfile.ZipFile(root/'pack.zip') as archive:
    assert archive.testzip() is None
    assert len(archive.namelist()) == 5
    print('ZIP: integrity verified; 3 required PDFs + selected cover letter + email')
