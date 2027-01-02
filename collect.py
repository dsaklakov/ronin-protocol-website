"""Public observations, UTC. Run from repository root. No keys or personal records."""
import csv, hashlib, io, json, math, os, re, tempfile, zipfile
from datetime import datetime, timedelta, timezone, date
from pathlib import Path
import duckdb, requests, yaml
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

now=datetime.now(timezone.utc).replace(microsecond=0)
today=now.date()
stamp=now.isoformat()
day=timedelta(days=1)
store=Path('data/observatory.json')
http=requests.Session()
http.mount('https://',HTTPAdapter(max_retries=Retry(total=2,backoff_factor=1,status_forcelist=[429,500,502,503,504])))
http.headers['User-Agent']='RoninObservatory/1.0 (+https://github.com/dsaklakov/ronin-protocol-website)'
sources={}
def require(ok,why):
    if not ok: raise ValueError(why)
def get(url):
    with http.get(url,timeout=(12,55),stream=True) as res:
        res.raise_for_status()
        buf=bytearray()
        for part in res.iter_content(65536):
            buf.extend(part)
            require(len(buf)<30000000,'payload size')
    sources[url]=hashlib.sha256(buf).hexdigest()
    return bytes(buf)
def noaa(reef=False):
    url=('https://www.coralreefwatch.noaa.gov/data_current/5km/v3.1_op/daily/csv/5km-v3.1_stats-alert01_baa5_dailyupdate.csv' if reef else 'https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_daily_mlo.csv')
    lines=get(url).decode('utf-8-sig').splitlines()
    if reef: require('Global %' in lines[0],'reef schema')
    rows=[]
    for r in csv.reader(lines,skipinitialspace=True):
        if not r or r[0].startswith('#') or r[0]=='Year':continue
        require(len(r)==(12 if reef else 5),'NOAA schema')
        d=date(*map(int,r[:3]))
        if d<today-370*day or d>=today: continue
        if reef:
            # Despite the % header the file uses fractions. Check against global pixel count.
            f=float(r[8])
            require(abs(f*54594-int(r[4]))<3,'reef units')
            x=round(100*f,3)
        else:
            x=float(r[4])
            if x<0:continue
        if not rows or rows[-1]!=[str(d),x]:rows.append([str(d),x])
    return rows
def metr():
    data=yaml.safe_load(get('https://metr.org/assets/benchmark_results_1_1.yaml'))
    require(data['benchmark_name']=='METR-Horizon-v1.1','benchmark version')
    rows=[]
    for name,item in data['results'].items():
        p=item['metrics']['p50_horizon_length']
        rows.append([str(item['release_date']),round(float(p['estimate']),4),name.replace('_inspect','').replace('_',' '),p.get('ci_low'),p.get('ci_high')])
    return sorted(rows)
def eu():
    days={}
    pending=None
    start=today.replace(day=1)
    for dt in [(start-day).replace(day=1),start]:
        if dt>=today:continue
        url=f'https://d3vax7phxnku8l.cloudfront.net/agg/pqt/data/tdb_data/global___full/aggregations/aggregated-simple-{dt}-parquet.zip'
        try:
            payload=get(url)
        except requests.HTTPError as e:
            # The official monthly aggregate is published asynchronously. A missing
            # current-month archive must not discard revised previous-month rows.
            if dt!=start or not days or e.response is None or e.response.status_code not in (403,404):
                raise
            pending=f'DSA current-month archive unavailable (HTTP {e.response.status_code})'
            break
        with tempfile.TemporaryDirectory() as tmp,zipfile.ZipFile(io.BytesIO(payload)) as z:
            require(sum(f.file_size for f in z.infolist())<180000000,'DSA size')
            for i,f in enumerate(z.infolist()):
                if f.filename.endswith('.parquet') and not f.is_dir():
                    Path(tmp,f'{i}.parquet').write_bytes(z.read(f))
            rows=duckdb.execute('select cast(created_at as date), automated_decision, sum("count") from read_parquet(?) group by 1,2',[tmp+'/*.parquet']).fetchall()
            for d,mode,n in rows:
                require(mode in ['AUTOMATED_DECISION_'+k for k in ['FULLY','PARTIALLY','NOT_AUTOMATED']] and n>=0,'DSA category')
                if d>=today:continue
                rec=days.setdefault(str(d),[0,0])
                rec[0]+=int(n)*int(mode.endswith('_FULLY'))
                rec[1]+=int(n)
    return [[d,round(100*a/b,3),a,b] for d,(a,b) in sorted(days.items()) if b],pending
def ioda():
    stop=int(now.replace(hour=0,minute=0,second=0).timestamp())
    start=stop-27*86400
    days={}
    for page in range(10):
        url=f'https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events?from={start}&until={stop}&entityType=country&limit=5000'+(f'&page={page}' if page else '')
        data=json.loads(get(url))
        require(not data['error'] and data['type']=='outages.events','IODA API')
        for e in data['data']:
            ts=int(e['start'])
            if not start<=ts<stop: continue
            loc=e['location']
            require(re.fullmatch('country/[A-Z]{2}',loc),'country code')
            days.setdefault(str(datetime.fromtimestamp(ts,timezone.utc).date()),set()).add(loc)
        if len(data['data'])<5000:break
    else:raise ValueError('pagination')
    return [[d,len(c)] for d,c in sorted(days.items())]
bounds={'co2':(300,600,250),'reef':(0,100,300),'eu':(0,100,20),'ioda':(1,260,20),'metr':(0,100000,15)}
def validate(k,rows,old):
    lo,hi,n=bounds[k]
    require(len(rows)>=n,'coverage')
    require(rows==sorted(rows),'order')
    require(len({(r[0],r[2] if k=='metr' else '') for r in rows})==len(rows),'duplicates')
    for d,x,*rest in rows:
        require(date.fromisoformat(d)<=today and math.isfinite(x) and lo<=x<=hi,'range')
    if old:
        require(rows[-1][0]>=old[-1][0],'date regression')
        require(set(x[0] for x in old if x[0]>=rows[0][0])<=set(x[0] for x in rows),'lost dates')
    json.dumps(rows,allow_nan=False)
def run():
    db=json.loads(store.read_text()) if store.exists() else {'version':1,'feeds':{}}
    feeds=db['feeds']
    for k,fn in dict(co2=noaa,reef=lambda:noaa(True),eu=eu,ioda=ioda,metr=metr).items():
        sources.clear()
        old=feeds.get(k,{}).get('rows',[])
        try:
            result=fn()
            rows,pending=result if k=='eu' else (result,None)
            validate(k,rows,old)
            # Keep historical daily observations; replace revised dates only.
            if k!='metr': rows=[r for r in old if r[0]<rows[0][0]]+rows
            if pending:
                require(k in feeds and old,'Full initial DSA snapshot required')
                feeds[k]=dict(ok=False,checked=feeds[k]['checked'],attempted=stamp,error=pending,sources={**feeds[k]['sources'],**sources},rows=rows)
                print('::warning::',k,pending,flush=True)
            else:
                feeds[k]=dict(ok=True,checked=stamp,sources=dict(sources),rows=rows)
            print(k,len(rows),rows[-1],flush=True)
        except Exception as e:
            print('::warning::',k,str(e)[:200],flush=True)
            if old:feeds[k].update(ok=False,attempted=stamp,error=str(e)[:200])
    require(set(feeds)==set(bounds),'Incomplete initial snapshot')
    db['attempt']=stamp
    store.parent.mkdir(exist_ok=True)
    temp=store.with_suffix('.tmp')
    temp.write_text(json.dumps(db,allow_nan=False,separators=(',',':'))+'\n')
    os.replace(temp,store)
if __name__=='__main__':run()
