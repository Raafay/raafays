#!/usr/bin/env python3
"""List the research papers published on a given day, with their summaries.

    python3 tools/science-papers.py 2026-12-21              headlines from leading journals
    python3 tools/science-papers.py 2026-12-21 heat school  only papers mentioning any of these words, with summaries
    python3 tools/science-papers.py 10.1038/s41467-026-80318-w   one paper by its DOI

Uses Crossref, the open index that publishers register papers with. No key needed.
"""
import html, json, re, sys, time, urllib.error, urllib.parse, urllib.request

JOURNALS = {
    'Nature': '1476-4687', 'Science': '1095-9203', 'Cell': '1097-4172', 'PNAS': '1091-6490', 'Science Advances': '2375-2548',
    'Nature Communications': '2041-1723', 'NEJM': '1533-4406', 'The Lancet': '1474-547X', 'BMJ': '1756-1833', 'JAMA': '1538-3598',
    'JAMA Network Open': '2574-3805', 'JAMA Internal Medicine': '2168-6114', 'PLOS Medicine': '1549-1676', 'eLife': '2050-084X',
    'Nature Medicine': '1546-170X', 'Nature Health': '3005-0693', 'Nature Cancer': '2662-1347', 'Nature Mental Health': '2731-6076',
    'Nature Human Behaviour': '2397-3374', 'Nature Neuroscience': '1546-1726', 'Nature Food': '2662-1355', 'Nature Cities': '2731-9997',
    'Nature Climate Change': '1758-6798', 'Nature Geoscience': '1752-0908', 'Nature Sustainability': '2398-9629', 'Nature Water': '2731-6084',
    'Nature Ecology & Evolution': '2397-334X', 'Nature Energy': '2058-7546', 'Nature Materials': '1476-4660', 'Nature Chemistry': '1755-4349',
    'Nature Catalysis': '2520-1158', 'Nature Synthesis': '2731-0582', 'Nature Nanotechnology': '1748-3395', 'Nature Electronics': '2520-1131',
    'Nature Physics': '1745-2481', 'Nature Photonics': '1749-4893', 'Nature Astronomy': '2397-3366', 'Nature Machine Intelligence': '2522-5839',
    'Nature Computational Science': '2662-8457', 'Nature Biotechnology': '1546-1696', 'Nature Biomedical Engineering': '2157-846X',
    'Science Robotics': '2470-9476', 'Joule': '2542-4351', 'Physical Review Letters': '1079-7114', 'Current Biology': '1879-0445',
}
SKIP = re.compile(r'^(author |publisher )?(correction|retraction|addendum|erratum|expression of concern)|^(reply|response) to ', re.I)


def ask(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'RaafaysScience/1.0 (https://raafays.com/science/)'})
    for wait in (5, 10, 20, 40, None):
        try:
            with urllib.request.urlopen(request, timeout=60) as reply:
                return json.load(reply)['message']
        except urllib.error.HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or wait is None:
                raise
        except (urllib.error.URLError, TimeoutError):
            if wait is None:
                raise
        time.sleep(wait)


def plain(text):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', text or ''))).strip()


def day(w):
    parts = (w.get('published-online') or w.get('published') or {}).get('date-parts', [[]])[0]
    return '-'.join(f'{n:02d}' for n in parts)


def summary(w):
    return plain(w.get('abstract')).removeprefix('Abstract ') or '(no summary in the index, so look for the press release or news coverage)'


def papers(date):
    names, found = list(JOURNALS.items()), []
    for i in range(0, len(names), 15):
        issns = ','.join('issn:' + n for _, n in names[i:i + 15])
        found += ask('https://api.crossref.org/works?' + urllib.parse.urlencode({
            'filter': f'{issns},type:journal-article,from-online-pub-date:{date},until-online-pub-date:{date}',
            'rows': 500, 'select': 'DOI,title,abstract,container-title,published-online,published'}))['items']
        time.sleep(2)
    rows = [(plain((w.get('container-title') or ['?'])[0]), plain((w.get('title') or ['?'])[0]), w) for w in found]
    return sorted((r for r in rows if not SKIP.search(r[1]) and not r[2]['DOI'].startswith('10.1038/d41586')), key=lambda r: (r[0], r[1]))


def main(args):
    if not args or args[0] in ('-h', '--help'):
        sys.exit(__doc__)
    if args[0].startswith('10.'):
        w = ask('https://api.crossref.org/works/' + urllib.parse.quote(args[0]))
        print(plain(w['title'][0]), '|', plain((w.get('container-title') or ['?'])[0]), '|', day(w))
        print('https://doi.org/' + w['DOI'], '\n' + summary(w))
        return
    rows, wanted = papers(args[0]), [a.lower() for a in args[1:]]
    if wanted:
        rows = [r for r in rows if any(x in (r[1] + ' ' + plain(r[2].get('abstract'))).lower() for x in wanted)]
    last = ''
    for journal, title, w in rows:
        if journal != last:
            print('\n' + journal)
            last = journal
        print('  ' + w['DOI'] + '  ' + title + ('' if w.get('abstract') else '  [no summary]'))
        if wanted:
            print('      ' + summary(w)[:1500])
    print(f'\n{len(rows)} papers published on {args[0]}.')


if __name__ == '__main__':
    main(sys.argv[1:])
