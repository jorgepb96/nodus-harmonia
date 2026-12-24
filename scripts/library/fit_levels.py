import json,numpy as np
w=dict((k,v) for k,v in json.load(open('works.json')));a=json.load(open('an2.json'))
A={('pop:mary','Little Lamb'):1.3,('pop:lightlyrow','Lightly'):1.6,('Ludwig van Beethoven:ode','alegriade'):2.4,('pop:twinkle','Star (Easy)'):1.8,('Johann Sebastian Bach:min114','BMV 114'):3.4,('Ludwig van Beethoven:elise','Bagatelle'):5.2,('Ludwig van Beethoven:elise','THIS ONE'):2.5,
('Johann Sebastian Bach:wtc846','Prelude I in C'):4.2,('Ludwig van Beethoven:moon1','Moonlight Sonata 1st'):5.3,('Muzio Clementi:cl361','Sonatina No.1 M'):4.3,('Erik Satie:gym1','Gymnopedie 1'):4,('Johann Sebastian Bach:inv772','Inventio 1'):5,('Johann Sebastian Bach:inv784','13'):5.2,
('Wolfgang Amadeus Mozart:k545','No. 16 - Allegro'):5.8,('Johann Pachelbel:canon','(easy)'):4.2,('Wolfgang Amadeus Mozart:turca','Rondo Alla'):6.3,('Frédéric Chopin:noc92','opus 9 number2'):6.3,('Claude Debussy:clair','III.'):7.2,('Claude Debussy:arab1','Premi'):7,('Sergei Rachmaninoff:prcis','Prelude'):8.3,
('Frédéric Chopin:fantimp','Fantasie'):9,('Ludwig van Beethoven:moon3','Beethoven Piano'):9.2,('Frédéric Chopin:balg','Op.23'):9.8,('Franz Liszt:campan','La Campanella Liszt'):10,('Frédéric Chopin:et1012','tude'):9.8,('Frédéric Chopin:et2511','tude'):10.4,('pop:mapleleaf','(Scott'):7.6,('pop:entertainer','(full)'):6.6,
('Carl Philipp Emanuel Bach:solf','Solf'):6,('Frédéric Chopin:pre284','en Mi'):4.3,('Frédéric Chopin:pre287','A major'):4.4,('Frédéric Chopin:walam','(Piano Solo)'):5,('Robert Schumann:happyf','happy'):4.3,('Robert Schumann:wildr','Wild Rider'):3.6,('Robert Schumann:melo','Schumann'):2.8,('Robert Schumann:soldm','Schumann'):3.3,('Robert Schumann:traum','Dream'):5.3,
('Georg Friedrich Händel:passac','Halvorsen'):6.2,('Franz Liszt:liebe3','major'):8.6,('Johann Friedrich Burgmüller:arabq','Burg'):4.4,('pop:amazing','(easy piano)'):3,('Frédéric Chopin:et103','E major'):9,('Frédéric Chopin:polher','A-flat'):9.8,('Johann Sebastian Bach:toccata565','(Piano sol'):8.3,('Johann Sebastian Bach:wtc847','847'):6.8,
('Claude Debussy:cathed','Claude'):7.6,('Claude Debussy:cheveux','Debussy -'):6.3,('Frédéric Chopin:wal642','Waltz'):6.8,('Frédéric Chopin:wal641','Chien'):7,('Ludwig van Beethoven:path2','Adagio'):6.2,('Friedrich Kuhlau:ku201','Fr'):4.8,('Johann Sebastian Bach:prel999','Prelude'):4.2,('Edvard Grieg:arietta','Ari'):4.6,('Scott Joplin:easyw','Easy'):7,('Erik Satie:gno1','Gno'):4.5,('Wolfgang Amadeus Mozart:fant397','Fan'):6.2,('Ludwig van Beethoven:sonatg','Son'):3.6,('Johann Sebastian Bach:muse126','D Major'):3.8,('Modest Mussorgsky:kiev','10'):8.6,('Maurice Ravel:jeuxd','Jeux'):10,('Alexander Scriabin:sc812','tude'):10,('pop:deckhalls','Deck the halls'):2.8,('pop:yankee','Yankee Doodle'):2.5}
def feat(f):
    R,L=f[0],f[1]; hi,lo=max(R,L),min(R,L)
    return [1,hi**.8,lo**.8,max(f[2],f[3])**.7,max(f[4],f[5])-1,min(f[4],f[5])-1,max(f[6],f[7])/12,min(f[8]+f[9],6),max(f[10],f[11])/12,min(f[10],f[11])/12,f[12],f[13],f[14],min(f[15],6)/6,max(f[16],f[17])]
X,Y,N=[],[],[]
for (k,s),v in A.items():
    r=[r for r in w.get(k,[]) if s in r['title']]
    if not r or 'f' not in a.get(r[0]['file'],{}): print('no',k,s);continue
    X.append(feat(a[r[0]['file']]['f']));Y.append(v);N.append(k+s)
X,Y=np.array(X),np.array(Y); m=X.mean(0);sd=X.std(0)+1e-9;sd[0]=1;m[0]=0
Z=(X-m)/sd
# non-negative ridge by projected gradient
b=np.zeros(Z.shape[1]);lam=2.5
def fit(Z,Y):
    b=np.zeros(Z.shape[1]);b[0]=Y.mean()
    L=np.linalg.eigvalsh(Z.T@Z).max()+lam
    for _ in range(20000):
        g=Z.T@(Z@b-Y)+lam*np.r_[0,b[1:]];b-=g/L;b[1:]=np.maximum(b[1:],0)
    return b
b=fit(Z,Y);p=Z@b
loo=np.array([Z[i]@fit(np.delete(Z,i,0),np.delete(Y,i)) for i in range(len(Y))])
print('rmse',np.sqrt(((p-Y)**2).mean()),'loo',np.sqrt(((loo-Y)**2).mean()))
c=b/sd;c0=b[0]-(b[1:]*m[1:]/sd[1:]).sum();c[0]=c0
print([round(float(x),3) for x in c])
for n,y,q in sorted(zip(N,Y,p),key=lambda t:-abs(t[1]-t[2]))[:14]:print(n,y,round(q,1))
import collections
al=[max(1,min(10,round(float(np.dot(feat(v['f']),c))))) for v in a.values() if 'f' in v and v['hands']==2];print(sorted(collections.Counter(al).items()))
al=[max(1,min(10,round(float(np.dot(feat(v['f']),c))))) for v in a.values() if 'f' in v and v['hands']==1];print(sorted(collections.Counter(al).items()))
