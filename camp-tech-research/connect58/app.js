/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */var dh=0,Wl=1,fh=2;var Xl=1,ph=2,Kn=3,Bn=0,He=1,pe=2,yi=0,fi=1,ql=2,Yl=3,Zl=4,Gs=5,Li=100,mh=101,gh=102,vh=103,xh=104,Ar=200,Vi=201,_h=202,yh=203,_a=204,ya=205,Mh=206,Sh=207,bh=208,wh=209,Th=210,Eh=211,Ah=212,Ch=213,Rh=214,Ga=0,Wa=1,Xa=2,ss=3,qa=4,Ya=5,Za=6,$a=7,$l=0,Ph=1,Ih=2,kn=0,Nh=1,Lh=2,Dh=3,Uh=4,Fh=5,zh=6,Oh=7;var Kl=300,cs=301,hs=302,Ka=303,Ja=304,Cr=306,pi=1e3,zn=1001,Ma=1002,Pe=1003,Bh=1004;var Rr=1005;var ye=1006,Qa=1007;var Tn=1008;var En=1009,Jl=1010,Ql=1011,Ws=1012,ja=1013,pn=1014,tn=1015,Hi=1016,to=1017,eo=1018,Xs=1020,jl=35902,tc=35899,ec=1021,nc=1022,Be=1023,Os=1026,qs=1027,Ys=1028,no=1029,ic=1030,io=1031;var so=1033,Pr=33776,Ir=33777,Nr=33778,Lr=33779,ro=35840,ao=35841,oo=35842,lo=35843,co=36196,ho=37492,uo=37496,fo=37808,po=37809,mo=37810,go=37811,vo=37812,xo=37813,_o=37814,yo=37815,Mo=37816,So=37817,bo=37818,wo=37819,To=37820,Eo=37821,Ao=36492,Co=36494,Ro=36495,Po=36283,Io=36284,No=36285,Lo=36286;var gr=2300,Sa=2301,xa=2302,Ol=2400,Bl=2401,kl=2402;var kh=3200,Vh=3201;var Hh=0,Gh=1,Vn="",Ye="srgb",mi="srgb-linear",vr="linear",oe="srgb";var is=7680;var Vl=519,Wh=512,Xh=513,qh=514,us=515,Yh=516,Zh=517,$h=518,Kh=519,Hl=35044;var An="300 es",On=2e3,xr=2001;var gi=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[t]===void 0&&(n[t]=[]),n[t].indexOf(e)===-1&&n[t].push(e)}hasEventListener(t,e){let n=this._listeners;return n===void 0?!1:n[t]!==void 0&&n[t].indexOf(e)!==-1}removeEventListener(t,e){let n=this._listeners;if(n===void 0)return;let s=n[t];if(s!==void 0){let r=s.indexOf(e);r!==-1&&s.splice(r,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let n=e[t.type];if(n!==void 0){t.target=this;let s=n.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,t);t.target=null}}},Xe=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var dl=Math.PI/180,ba=180/Math.PI;function Dr(){let i=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Xe[i&255]+Xe[i>>8&255]+Xe[i>>16&255]+Xe[i>>24&255]+"-"+Xe[t&255]+Xe[t>>8&255]+"-"+Xe[t>>16&15|64]+Xe[t>>24&255]+"-"+Xe[e&63|128]+Xe[e>>8&255]+"-"+Xe[e>>16&255]+Xe[e>>24&255]+Xe[n&255]+Xe[n>>8&255]+Xe[n>>16&255]+Xe[n>>24&255]).toLowerCase()}function Qt(i,t,e){return Math.max(t,Math.min(e,i))}function Xd(i,t){return(i%t+t)%t}function fl(i,t,e){return(1-e)*i+e*t}function cr(i,t){switch(t.constructor){case Float32Array:return i;case Uint32Array:return i/4294967295;case Uint16Array:return i/65535;case Uint8Array:return i/255;case Int32Array:return Math.max(i/2147483647,-1);case Int16Array:return Math.max(i/32767,-1);case Int8Array:return Math.max(i/127,-1);default:throw new Error("Invalid component type.")}}function sn(i,t){switch(t.constructor){case Float32Array:return i;case Uint32Array:return Math.round(i*4294967295);case Uint16Array:return Math.round(i*65535);case Uint8Array:return Math.round(i*255);case Int32Array:return Math.round(i*2147483647);case Int16Array:return Math.round(i*32767);case Int8Array:return Math.round(i*127);default:throw new Error("Invalid component type.")}}var Yt=class i{constructor(t=0,e=0){i.prototype.isVector2=!0,this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,n=this.y,s=t.elements;return this.x=s[0]*e+s[3]*n+s[6],this.y=s[1]*e+s[4]*n+s[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=Qt(this.x,t.x,e.x),this.y=Qt(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=Qt(this.x,t,e),this.y=Qt(this.y,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Qt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(Qt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y;return e*e+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let n=Math.cos(e),s=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*n-a*s+t.x,this.y=r*s+a*n+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},Oe=class{constructor(t=0,e=0,n=0,s=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=n,this._w=s}static slerpFlat(t,e,n,s,r,a,o){let c=n[s+0],l=n[s+1],h=n[s+2],u=n[s+3],d=r[a+0],f=r[a+1],g=r[a+2],x=r[a+3];if(o===0){t[e+0]=c,t[e+1]=l,t[e+2]=h,t[e+3]=u;return}if(o===1){t[e+0]=d,t[e+1]=f,t[e+2]=g,t[e+3]=x;return}if(u!==x||c!==d||l!==f||h!==g){let m=1-o,p=c*d+l*f+h*g+u*x,w=p>=0?1:-1,_=1-p*p;if(_>Number.EPSILON){let y=Math.sqrt(_),E=Math.atan2(y,p*w);m=Math.sin(m*E)/y,o=Math.sin(o*E)/y}let v=o*w;if(c=c*m+d*v,l=l*m+f*v,h=h*m+g*v,u=u*m+x*v,m===1-o){let y=1/Math.sqrt(c*c+l*l+h*h+u*u);c*=y,l*=y,h*=y,u*=y}}t[e]=c,t[e+1]=l,t[e+2]=h,t[e+3]=u}static multiplyQuaternionsFlat(t,e,n,s,r,a){let o=n[s],c=n[s+1],l=n[s+2],h=n[s+3],u=r[a],d=r[a+1],f=r[a+2],g=r[a+3];return t[e]=o*g+h*u+c*f-l*d,t[e+1]=c*g+h*d+l*u-o*f,t[e+2]=l*g+h*f+o*d-c*u,t[e+3]=h*g-o*u-c*d-l*f,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,n,s){return this._x=t,this._y=e,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let n=t._x,s=t._y,r=t._z,a=t._order,o=Math.cos,c=Math.sin,l=o(n/2),h=o(s/2),u=o(r/2),d=c(n/2),f=c(s/2),g=c(r/2);switch(a){case"XYZ":this._x=d*h*u+l*f*g,this._y=l*f*u-d*h*g,this._z=l*h*g+d*f*u,this._w=l*h*u-d*f*g;break;case"YXZ":this._x=d*h*u+l*f*g,this._y=l*f*u-d*h*g,this._z=l*h*g-d*f*u,this._w=l*h*u+d*f*g;break;case"ZXY":this._x=d*h*u-l*f*g,this._y=l*f*u+d*h*g,this._z=l*h*g+d*f*u,this._w=l*h*u-d*f*g;break;case"ZYX":this._x=d*h*u-l*f*g,this._y=l*f*u+d*h*g,this._z=l*h*g-d*f*u,this._w=l*h*u+d*f*g;break;case"YZX":this._x=d*h*u+l*f*g,this._y=l*f*u+d*h*g,this._z=l*h*g-d*f*u,this._w=l*h*u-d*f*g;break;case"XZY":this._x=d*h*u-l*f*g,this._y=l*f*u-d*h*g,this._z=l*h*g+d*f*u,this._w=l*h*u+d*f*g;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let n=e/2,s=Math.sin(n);return this._x=t.x*s,this._y=t.y*s,this._z=t.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,n=e[0],s=e[4],r=e[8],a=e[1],o=e[5],c=e[9],l=e[2],h=e[6],u=e[10],d=n+o+u;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-c)*f,this._y=(r-l)*f,this._z=(a-s)*f}else if(n>o&&n>u){let f=2*Math.sqrt(1+n-o-u);this._w=(h-c)/f,this._x=.25*f,this._y=(s+a)/f,this._z=(r+l)/f}else if(o>u){let f=2*Math.sqrt(1+o-n-u);this._w=(r-l)/f,this._x=(s+a)/f,this._y=.25*f,this._z=(c+h)/f}else{let f=2*Math.sqrt(1+u-n-o);this._w=(a-s)/f,this._x=(r+l)/f,this._y=(c+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let n=t.dot(e)+1;return n<1e-8?(n=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=n):(this._x=0,this._y=-t.z,this._z=t.y,this._w=n)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=n),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(Qt(this.dot(t),-1,1)))}rotateTowards(t,e){let n=this.angleTo(t);if(n===0)return this;let s=Math.min(1,e/n);return this.slerp(t,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let n=t._x,s=t._y,r=t._z,a=t._w,o=e._x,c=e._y,l=e._z,h=e._w;return this._x=n*h+a*o+s*l-r*c,this._y=s*h+a*c+r*o-n*l,this._z=r*h+a*l+n*c-s*o,this._w=a*h-n*o-s*c-r*l,this._onChangeCallback(),this}slerp(t,e){if(e===0)return this;if(e===1)return this.copy(t);let n=this._x,s=this._y,r=this._z,a=this._w,o=a*t._w+n*t._x+s*t._y+r*t._z;if(o<0?(this._w=-t._w,this._x=-t._x,this._y=-t._y,this._z=-t._z,o=-o):this.copy(t),o>=1)return this._w=a,this._x=n,this._y=s,this._z=r,this;let c=1-o*o;if(c<=Number.EPSILON){let f=1-e;return this._w=f*a+e*this._w,this._x=f*n+e*this._x,this._y=f*s+e*this._y,this._z=f*r+e*this._z,this.normalize(),this}let l=Math.sqrt(c),h=Math.atan2(l,o),u=Math.sin((1-e)*h)/l,d=Math.sin(e*h)/l;return this._w=a*u+this._w*d,this._x=n*u+this._x*d,this._y=s*u+this._y*d,this._z=r*u+this._z*d,this._onChangeCallback(),this}slerpQuaternions(t,e,n){return this.copy(t).slerp(e,n)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(t),s*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},G=class i{constructor(t=0,e=0,n=0){i.prototype.isVector3=!0,this.x=t,this.y=e,this.z=n}set(t,e,n){return n===void 0&&(n=this.z),this.x=t,this.y=e,this.z=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(Yc.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(Yc.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[3]*n+r[6]*s,this.y=r[1]*e+r[4]*n+r[7]*s,this.z=r[2]*e+r[5]*n+r[8]*s,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=t.elements,a=1/(r[3]*e+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*e+r[4]*n+r[8]*s+r[12])*a,this.y=(r[1]*e+r[5]*n+r[9]*s+r[13])*a,this.z=(r[2]*e+r[6]*n+r[10]*s+r[14])*a,this}applyQuaternion(t){let e=this.x,n=this.y,s=this.z,r=t.x,a=t.y,o=t.z,c=t.w,l=2*(a*s-o*n),h=2*(o*e-r*s),u=2*(r*n-a*e);return this.x=e+c*l+a*u-o*h,this.y=n+c*h+o*l-r*u,this.z=s+c*u+r*h-a*l,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[4]*n+r[8]*s,this.y=r[1]*e+r[5]*n+r[9]*s,this.z=r[2]*e+r[6]*n+r[10]*s,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=Qt(this.x,t.x,e.x),this.y=Qt(this.y,t.y,e.y),this.z=Qt(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=Qt(this.x,t,e),this.y=Qt(this.y,t,e),this.z=Qt(this.z,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Qt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let n=t.x,s=t.y,r=t.z,a=e.x,o=e.y,c=e.z;return this.x=s*c-r*o,this.y=r*a-n*c,this.z=n*o-s*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let n=t.dot(this)/e;return this.copy(t).multiplyScalar(n)}projectOnPlane(t){return pl.copy(this).projectOnVector(t),this.sub(pl)}reflect(t){return this.sub(pl.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(Qt(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y,s=this.z-t.z;return e*e+n*n+s*s}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,n){let s=Math.sin(e)*t;return this.x=s*Math.sin(n),this.y=Math.cos(e)*t,this.z=s*Math.cos(n),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,n){return this.x=t*Math.sin(e),this.y=n,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),n=this.setFromMatrixColumn(t,1).length(),s=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=n,this.z=s,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,n=Math.sqrt(1-e*e);return this.x=n*Math.cos(t),this.y=e,this.z=n*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},pl=new G,Yc=new Oe,Xt=class i{constructor(t,e,n,s,r,a,o,c,l){i.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,c,l)}set(t,e,n,s,r,a,o,c,l){let h=this.elements;return h[0]=t,h[1]=s,h[2]=o,h[3]=e,h[4]=r,h[5]=c,h[6]=n,h[7]=a,h[8]=l,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],this}extractBasis(t,e,n){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[3],c=n[6],l=n[1],h=n[4],u=n[7],d=n[2],f=n[5],g=n[8],x=s[0],m=s[3],p=s[6],w=s[1],_=s[4],v=s[7],y=s[2],E=s[5],A=s[8];return r[0]=a*x+o*w+c*y,r[3]=a*m+o*_+c*E,r[6]=a*p+o*v+c*A,r[1]=l*x+h*w+u*y,r[4]=l*m+h*_+u*E,r[7]=l*p+h*v+u*A,r[2]=d*x+f*w+g*y,r[5]=d*m+f*_+g*E,r[8]=d*p+f*v+g*A,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],c=t[6],l=t[7],h=t[8];return e*a*h-e*o*l-n*r*h+n*o*c+s*r*l-s*a*c}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],c=t[6],l=t[7],h=t[8],u=h*a-o*l,d=o*c-h*r,f=l*r-a*c,g=e*u+n*d+s*f;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/g;return t[0]=u*x,t[1]=(s*l-h*n)*x,t[2]=(o*n-s*a)*x,t[3]=d*x,t[4]=(h*e-s*c)*x,t[5]=(s*r-o*e)*x,t[6]=f*x,t[7]=(n*c-l*e)*x,t[8]=(a*e-n*r)*x,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,n,s,r,a,o){let c=Math.cos(r),l=Math.sin(r);return this.set(n*c,n*l,-n*(c*a+l*o)+a+t,-s*l,s*c,-s*(-l*a+c*o)+o+e,0,0,1),this}scale(t,e){return this.premultiply(ml.makeScale(t,e)),this}rotate(t){return this.premultiply(ml.makeRotation(-t)),this}translate(t,e){return this.premultiply(ml.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,n,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<9;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<9;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t}clone(){return new this.constructor().fromArray(this.elements)}},ml=new Xt;function sc(i){for(let t=i.length-1;t>=0;--t)if(i[t]>=65535)return!0;return!1}function _r(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Jh(){let i=_r("canvas");return i.style.display="block",i}var Zc={};function Bs(i){i in Zc||(Zc[i]=!0,console.warn(i))}function Qh(i,t,e){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(t,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:n()}}setTimeout(r,e)})}var $c=new Xt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Kc=new Xt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function qd(){let i={enabled:!0,workingColorSpace:mi,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===oe&&(s.r=di(s.r),s.g=di(s.g),s.b=di(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===oe&&(s.r=zs(s.r),s.g=zs(s.g),s.b=zs(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Vn?vr:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[r].toXYZ).multiply(this.spaces[a].fromXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(s,r){return Bs("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),i.workingToColorSpace(s,r)},toWorkingColorSpace:function(s,r){return Bs("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),i.colorSpaceToWorking(s,r)}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[mi]:{primaries:t,whitePoint:n,transfer:vr,toXYZ:$c,fromXYZ:Kc,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:Ye},outputColorSpaceConfig:{drawingBufferColorSpace:Ye}},[Ye]:{primaries:t,whitePoint:n,transfer:oe,toXYZ:$c,fromXYZ:Kc,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:Ye}}}),i}var ie=qd();function di(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function zs(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var ws,wa=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let n;if(t instanceof HTMLCanvasElement)n=t;else{ws===void 0&&(ws=_r("canvas")),ws.width=t.width,ws.height=t.height;let s=ws.getContext("2d");t instanceof ImageData?s.putImageData(t,0,0):s.drawImage(t,0,0,t.width,t.height),n=ws}return n.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=_r("canvas");e.width=t.width,e.height=t.height;let n=e.getContext("2d");n.drawImage(t,0,0,t.width,t.height);let s=n.getImageData(0,0,t.width,t.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=di(r[a]/255)*255;return n.putImageData(s,0,0),e}else if(t.data){let e=t.data.slice(0);for(let n=0;n<e.length;n++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[n]=Math.floor(di(e[n]/255)*255):e[n]=di(e[n]);return{data:e,width:t.width,height:t.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Yd=0,ks=class{constructor(t=null){this.isSource=!0,Object.defineProperty(this,"id",{value:Yd++}),this.uuid=Dr(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):e instanceof VideoFrame?t.set(e.displayHeight,e.displayWidth,0):e!==null?t.set(e.width,e.height,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(gl(s[a].image)):r.push(gl(s[a]))}else r=gl(s);n.url=r}return e||(t.images[this.uuid]=n),n}};function gl(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?wa.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var Zd=0,vl=new G,Ve=class i extends gi{constructor(t=i.DEFAULT_IMAGE,e=i.DEFAULT_MAPPING,n=zn,s=zn,r=ye,a=Tn,o=Be,c=En,l=i.DEFAULT_ANISOTROPY,h=Vn){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Zd++}),this.uuid=Dr(),this.name="",this.source=new ks(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=l,this.format=o,this.internalFormat=null,this.type=c,this.offset=new Yt(0,0),this.repeat=new Yt(1,1),this.center=new Yt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Xt,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0}get width(){return this.source.getSize(vl).x}get height(){return this.source.getSize(vl).y}get depth(){return this.source.getSize(vl).z}get image(){return this.source.data}set image(t=null){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let n=t[e];if(n===void 0){console.warn(`THREE.Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){console.warn(`THREE.Texture.setValues(): property '${e}' does not exist.`);continue}s&&n&&s.isVector2&&n.isVector2||s&&n&&s.isVector3&&n.isVector3||s&&n&&s.isMatrix3&&n.isMatrix3?s.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),e||(t.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==Kl)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case pi:t.x=t.x-Math.floor(t.x);break;case zn:t.x=t.x<0?0:1;break;case Ma:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case pi:t.y=t.y-Math.floor(t.y);break;case zn:t.y=t.y<0?0:1;break;case Ma:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};Ve.DEFAULT_IMAGE=null;Ve.DEFAULT_MAPPING=Kl;Ve.DEFAULT_ANISOTROPY=1;var re=class i{constructor(t=0,e=0,n=0,s=1){i.prototype.isVector4=!0,this.x=t,this.y=e,this.z=n,this.w=s}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,n,s){return this.x=t,this.y=e,this.z=n,this.w=s,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*n+a[8]*s+a[12]*r,this.y=a[1]*e+a[5]*n+a[9]*s+a[13]*r,this.z=a[2]*e+a[6]*n+a[10]*s+a[14]*r,this.w=a[3]*e+a[7]*n+a[11]*s+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);let e=Math.sqrt(1-t.w*t.w);return e<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/e,this.y=t.y/e,this.z=t.z/e),this}setAxisAngleFromRotationMatrix(t){let e,n,s,r,c=t.elements,l=c[0],h=c[4],u=c[8],d=c[1],f=c[5],g=c[9],x=c[2],m=c[6],p=c[10];if(Math.abs(h-d)<.01&&Math.abs(u-x)<.01&&Math.abs(g-m)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+x)<.1&&Math.abs(g+m)<.1&&Math.abs(l+f+p-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let _=(l+1)/2,v=(f+1)/2,y=(p+1)/2,E=(h+d)/4,A=(u+x)/4,P=(g+m)/4;return _>v&&_>y?_<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(_),s=E/n,r=A/n):v>y?v<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(v),n=E/s,r=P/s):y<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(y),n=A/r,s=P/r),this.set(n,s,r,e),this}let w=Math.sqrt((m-g)*(m-g)+(u-x)*(u-x)+(d-h)*(d-h));return Math.abs(w)<.001&&(w=1),this.x=(m-g)/w,this.y=(u-x)/w,this.z=(d-h)/w,this.w=Math.acos((l+f+p-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=Qt(this.x,t.x,e.x),this.y=Qt(this.y,t.y,e.y),this.z=Qt(this.z,t.z,e.z),this.w=Qt(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=Qt(this.x,t,e),this.y=Qt(this.y,t,e),this.z=Qt(this.z,t,e),this.w=Qt(this.w,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Qt(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this.w=t.w+(e.w-t.w)*n,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},Ta=class extends gi{constructor(t=1,e=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:ye,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1},n),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=n.depth,this.scissor=new re(0,0,t,e),this.scissorTest=!1,this.viewport=new re(0,0,t,e);let s={width:t,height:e,depth:n.depth},r=new Ve(s);this.textures=[];let a=n.count;for(let o=0;o<a;o++)this.textures[o]=r.clone(),this.textures[o].isRenderTargetTexture=!0,this.textures[o].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview}_setTextureOptions(t={}){let e={minFilter:ye,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),t!==null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,n=1){if(this.width!==t||this.height!==e||this.depth!==n){this.width=t,this.height=e,this.depth=n;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=t,this.textures[s].image.height=e,this.textures[s].image.depth=n,this.textures[s].isArrayTexture=this.textures[s].image.depth>1;this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,n=t.textures.length;e<n;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let s=Object.assign({},t.textures[e].image);this.textures[e].source=new ks(s)}return this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,t.depthTexture!==null&&(this.depthTexture=t.depthTexture.clone()),this.samples=t.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},Ze=class extends Ta{constructor(t=1,e=1,n={}){super(t,e,n),this.isWebGLRenderTarget=!0}},rs=class extends Ve{constructor(t=null,e=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=Pe,this.minFilter=Pe,this.wrapR=zn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}};var Vs=class extends Ve{constructor(t=null,e=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=Pe,this.minFilter=Pe,this.wrapR=zn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var $e=class{constructor(t=new G(1/0,1/0,1/0),e=new G(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e+=3)this.expandByPoint(Dn.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,n=t.count;e<n;e++)this.expandByPoint(Dn.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=Dn.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let n=t.geometry;if(n!==void 0){let r=n.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,Dn):Dn.fromBufferAttribute(r,a),Dn.applyMatrix4(t.matrixWorld),this.expandByPoint(Dn);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),Qr.copy(t.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Qr.copy(n.boundingBox)),Qr.applyMatrix4(t.matrixWorld),this.union(Qr)}let s=t.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return this.clampPoint(t.center,Dn),Dn.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,n;return t.normal.x>0?(e=t.normal.x*this.min.x,n=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,n=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,n+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,n+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,n+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,n+=t.normal.z*this.min.z),e<=-t.constant&&n>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(hr),jr.subVectors(this.max,hr),Ts.subVectors(t.a,hr),Es.subVectors(t.b,hr),As.subVectors(t.c,hr),Ei.subVectors(Es,Ts),Ai.subVectors(As,Es),ji.subVectors(Ts,As);let e=[0,-Ei.z,Ei.y,0,-Ai.z,Ai.y,0,-ji.z,ji.y,Ei.z,0,-Ei.x,Ai.z,0,-Ai.x,ji.z,0,-ji.x,-Ei.y,Ei.x,0,-Ai.y,Ai.x,0,-ji.y,ji.x,0];return!xl(e,Ts,Es,As,jr)||(e=[1,0,0,0,1,0,0,0,1],!xl(e,Ts,Es,As,jr))?!1:(ta.crossVectors(Ei,Ai),e=[ta.x,ta.y,ta.z],xl(e,Ts,Es,As,jr))}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Dn).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Dn).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(oi[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),oi[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),oi[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),oi[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),oi[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),oi[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),oi[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),oi[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(oi),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},oi=[new G,new G,new G,new G,new G,new G,new G,new G],Dn=new G,Qr=new $e,Ts=new G,Es=new G,As=new G,Ei=new G,Ai=new G,ji=new G,hr=new G,jr=new G,ta=new G,ts=new G;function xl(i,t,e,n,s){for(let r=0,a=i.length-3;r<=a;r+=3){ts.fromArray(i,r);let o=s.x*Math.abs(ts.x)+s.y*Math.abs(ts.y)+s.z*Math.abs(ts.z),c=t.dot(ts),l=e.dot(ts),h=n.dot(ts);if(Math.max(-Math.max(c,l,h),Math.min(c,l,h))>o)return!1}return!0}var $d=new $e,ur=new G,_l=new G,rn=class{constructor(t=new G,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let n=this.center;e!==void 0?n.copy(e):$d.setFromPoints(t).getCenter(n);let s=0;for(let r=0,a=t.length;r<a;r++)s=Math.max(s,n.distanceToSquared(t[r]));return this.radius=Math.sqrt(s),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let n=this.center.distanceToSquared(t);return e.copy(t),n>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;ur.subVectors(t,this.center);let e=ur.lengthSq();if(e>this.radius*this.radius){let n=Math.sqrt(e),s=(n-this.radius)*.5;this.center.addScaledVector(ur,s/n),this.radius+=s}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(_l.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(ur.copy(t.center).add(_l)),this.expandByPoint(ur.copy(t.center).sub(_l))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},li=new G,yl=new G,ea=new G,Ci=new G,Ml=new G,na=new G,Sl=new G,Ea=class{constructor(t=new G,e=new G(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,li)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let n=e.dot(this.direction);return n<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=li.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(li.copy(this.origin).addScaledVector(this.direction,e),li.distanceToSquared(t))}distanceSqToSegment(t,e,n,s){yl.copy(t).add(e).multiplyScalar(.5),ea.copy(e).sub(t).normalize(),Ci.copy(this.origin).sub(yl);let r=t.distanceTo(e)*.5,a=-this.direction.dot(ea),o=Ci.dot(this.direction),c=-Ci.dot(ea),l=Ci.lengthSq(),h=Math.abs(1-a*a),u,d,f,g;if(h>0)if(u=a*c-o,d=a*o-c,g=r*h,u>=0)if(d>=-g)if(d<=g){let x=1/h;u*=x,d*=x,f=u*(u+a*d+2*o)+d*(a*u+d+2*c)+l}else d=r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*c)+l;else d=-r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*c)+l;else d<=-g?(u=Math.max(0,-(-a*r+o)),d=u>0?-r:Math.min(Math.max(-r,-c),r),f=-u*u+d*(d+2*c)+l):d<=g?(u=0,d=Math.min(Math.max(-r,-c),r),f=d*(d+2*c)+l):(u=Math.max(0,-(a*r+o)),d=u>0?r:Math.min(Math.max(-r,-c),r),f=-u*u+d*(d+2*c)+l);else d=a>0?-r:r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*c)+l;return n&&n.copy(this.origin).addScaledVector(this.direction,u),s&&s.copy(yl).addScaledVector(ea,d),f}intersectSphere(t,e){li.subVectors(t.center,this.origin);let n=li.dot(this.direction),s=li.dot(li)-n*n,r=t.radius*t.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=n-a,c=n+a;return c<0?null:o<0?this.at(c,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(t.normal)+t.constant)/e;return n>=0?n:null}intersectPlane(t,e){let n=this.distanceToPlane(t);return n===null?null:this.at(n,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let n,s,r,a,o,c,l=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return l>=0?(n=(t.min.x-d.x)*l,s=(t.max.x-d.x)*l):(n=(t.max.x-d.x)*l,s=(t.min.x-d.x)*l),h>=0?(r=(t.min.y-d.y)*h,a=(t.max.y-d.y)*h):(r=(t.max.y-d.y)*h,a=(t.min.y-d.y)*h),n>a||r>s||((r>n||isNaN(n))&&(n=r),(a<s||isNaN(s))&&(s=a),u>=0?(o=(t.min.z-d.z)*u,c=(t.max.z-d.z)*u):(o=(t.max.z-d.z)*u,c=(t.min.z-d.z)*u),n>c||o>s)||((o>n||n!==n)&&(n=o),(c<s||s!==s)&&(s=c),s<0)?null:this.at(n>=0?n:s,e)}intersectsBox(t){return this.intersectBox(t,li)!==null}intersectTriangle(t,e,n,s,r){Ml.subVectors(e,t),na.subVectors(n,t),Sl.crossVectors(Ml,na);let a=this.direction.dot(Sl),o;if(a>0){if(s)return null;o=1}else if(a<0)o=-1,a=-a;else return null;Ci.subVectors(this.origin,t);let c=o*this.direction.dot(na.crossVectors(Ci,na));if(c<0)return null;let l=o*this.direction.dot(Ml.cross(Ci));if(l<0||c+l>a)return null;let h=-o*Ci.dot(Sl);return h<0?null:this.at(h/a,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Wt=class i{constructor(t,e,n,s,r,a,o,c,l,h,u,d,f,g,x,m){i.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,c,l,h,u,d,f,g,x,m)}set(t,e,n,s,r,a,o,c,l,h,u,d,f,g,x,m){let p=this.elements;return p[0]=t,p[4]=e,p[8]=n,p[12]=s,p[1]=r,p[5]=a,p[9]=o,p[13]=c,p[2]=l,p[6]=h,p[10]=u,p[14]=d,p[3]=f,p[7]=g,p[11]=x,p[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new i().fromArray(this.elements)}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],e[9]=n[9],e[10]=n[10],e[11]=n[11],e[12]=n[12],e[13]=n[13],e[14]=n[14],e[15]=n[15],this}copyPosition(t){let e=this.elements,n=t.elements;return e[12]=n[12],e[13]=n[13],e[14]=n[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,n){return t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(t,e,n){return this.set(t.x,e.x,n.x,0,t.y,e.y,n.y,0,t.z,e.z,n.z,0,0,0,0,1),this}extractRotation(t){let e=this.elements,n=t.elements,s=1/Cs.setFromMatrixColumn(t,0).length(),r=1/Cs.setFromMatrixColumn(t,1).length(),a=1/Cs.setFromMatrixColumn(t,2).length();return e[0]=n[0]*s,e[1]=n[1]*s,e[2]=n[2]*s,e[3]=0,e[4]=n[4]*r,e[5]=n[5]*r,e[6]=n[6]*r,e[7]=0,e[8]=n[8]*a,e[9]=n[9]*a,e[10]=n[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,n=t.x,s=t.y,r=t.z,a=Math.cos(n),o=Math.sin(n),c=Math.cos(s),l=Math.sin(s),h=Math.cos(r),u=Math.sin(r);if(t.order==="XYZ"){let d=a*h,f=a*u,g=o*h,x=o*u;e[0]=c*h,e[4]=-c*u,e[8]=l,e[1]=f+g*l,e[5]=d-x*l,e[9]=-o*c,e[2]=x-d*l,e[6]=g+f*l,e[10]=a*c}else if(t.order==="YXZ"){let d=c*h,f=c*u,g=l*h,x=l*u;e[0]=d+x*o,e[4]=g*o-f,e[8]=a*l,e[1]=a*u,e[5]=a*h,e[9]=-o,e[2]=f*o-g,e[6]=x+d*o,e[10]=a*c}else if(t.order==="ZXY"){let d=c*h,f=c*u,g=l*h,x=l*u;e[0]=d-x*o,e[4]=-a*u,e[8]=g+f*o,e[1]=f+g*o,e[5]=a*h,e[9]=x-d*o,e[2]=-a*l,e[6]=o,e[10]=a*c}else if(t.order==="ZYX"){let d=a*h,f=a*u,g=o*h,x=o*u;e[0]=c*h,e[4]=g*l-f,e[8]=d*l+x,e[1]=c*u,e[5]=x*l+d,e[9]=f*l-g,e[2]=-l,e[6]=o*c,e[10]=a*c}else if(t.order==="YZX"){let d=a*c,f=a*l,g=o*c,x=o*l;e[0]=c*h,e[4]=x-d*u,e[8]=g*u+f,e[1]=u,e[5]=a*h,e[9]=-o*h,e[2]=-l*h,e[6]=f*u+g,e[10]=d-x*u}else if(t.order==="XZY"){let d=a*c,f=a*l,g=o*c,x=o*l;e[0]=c*h,e[4]=-u,e[8]=l*h,e[1]=d*u+x,e[5]=a*h,e[9]=f*u-g,e[2]=g*u-f,e[6]=o*h,e[10]=x*u+d}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(Kd,t,Jd)}lookAt(t,e,n){let s=this.elements;return hn.subVectors(t,e),hn.lengthSq()===0&&(hn.z=1),hn.normalize(),Ri.crossVectors(n,hn),Ri.lengthSq()===0&&(Math.abs(n.z)===1?hn.x+=1e-4:hn.z+=1e-4,hn.normalize(),Ri.crossVectors(n,hn)),Ri.normalize(),ia.crossVectors(hn,Ri),s[0]=Ri.x,s[4]=ia.x,s[8]=hn.x,s[1]=Ri.y,s[5]=ia.y,s[9]=hn.y,s[2]=Ri.z,s[6]=ia.z,s[10]=hn.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[4],c=n[8],l=n[12],h=n[1],u=n[5],d=n[9],f=n[13],g=n[2],x=n[6],m=n[10],p=n[14],w=n[3],_=n[7],v=n[11],y=n[15],E=s[0],A=s[4],P=s[8],S=s[12],b=s[1],R=s[5],L=s[9],D=s[13],I=s[2],N=s[6],O=s[10],X=s[14],B=s[3],Q=s[7],j=s[11],st=s[15];return r[0]=a*E+o*b+c*I+l*B,r[4]=a*A+o*R+c*N+l*Q,r[8]=a*P+o*L+c*O+l*j,r[12]=a*S+o*D+c*X+l*st,r[1]=h*E+u*b+d*I+f*B,r[5]=h*A+u*R+d*N+f*Q,r[9]=h*P+u*L+d*O+f*j,r[13]=h*S+u*D+d*X+f*st,r[2]=g*E+x*b+m*I+p*B,r[6]=g*A+x*R+m*N+p*Q,r[10]=g*P+x*L+m*O+p*j,r[14]=g*S+x*D+m*X+p*st,r[3]=w*E+_*b+v*I+y*B,r[7]=w*A+_*R+v*N+y*Q,r[11]=w*P+_*L+v*O+y*j,r[15]=w*S+_*D+v*X+y*st,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[4],s=t[8],r=t[12],a=t[1],o=t[5],c=t[9],l=t[13],h=t[2],u=t[6],d=t[10],f=t[14],g=t[3],x=t[7],m=t[11],p=t[15];return g*(+r*c*u-s*l*u-r*o*d+n*l*d+s*o*f-n*c*f)+x*(+e*c*f-e*l*d+r*a*d-s*a*f+s*l*h-r*c*h)+m*(+e*l*u-e*o*f-r*a*u+n*a*f+r*o*h-n*l*h)+p*(-s*o*h-e*c*u+e*o*d+s*a*u-n*a*d+n*c*h)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,n){let s=this.elements;return t.isVector3?(s[12]=t.x,s[13]=t.y,s[14]=t.z):(s[12]=t,s[13]=e,s[14]=n),this}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],c=t[6],l=t[7],h=t[8],u=t[9],d=t[10],f=t[11],g=t[12],x=t[13],m=t[14],p=t[15],w=u*m*l-x*d*l+x*c*f-o*m*f-u*c*p+o*d*p,_=g*d*l-h*m*l-g*c*f+a*m*f+h*c*p-a*d*p,v=h*x*l-g*u*l+g*o*f-a*x*f-h*o*p+a*u*p,y=g*u*c-h*x*c-g*o*d+a*x*d+h*o*m-a*u*m,E=e*w+n*_+s*v+r*y;if(E===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let A=1/E;return t[0]=w*A,t[1]=(x*d*r-u*m*r-x*s*f+n*m*f+u*s*p-n*d*p)*A,t[2]=(o*m*r-x*c*r+x*s*l-n*m*l-o*s*p+n*c*p)*A,t[3]=(u*c*r-o*d*r-u*s*l+n*d*l+o*s*f-n*c*f)*A,t[4]=_*A,t[5]=(h*m*r-g*d*r+g*s*f-e*m*f-h*s*p+e*d*p)*A,t[6]=(g*c*r-a*m*r-g*s*l+e*m*l+a*s*p-e*c*p)*A,t[7]=(a*d*r-h*c*r+h*s*l-e*d*l-a*s*f+e*c*f)*A,t[8]=v*A,t[9]=(g*u*r-h*x*r-g*n*f+e*x*f+h*n*p-e*u*p)*A,t[10]=(a*x*r-g*o*r+g*n*l-e*x*l-a*n*p+e*o*p)*A,t[11]=(h*o*r-a*u*r-h*n*l+e*u*l+a*n*f-e*o*f)*A,t[12]=y*A,t[13]=(h*x*s-g*u*s+g*n*d-e*x*d-h*n*m+e*u*m)*A,t[14]=(g*o*s-a*x*s-g*n*c+e*x*c+a*n*m-e*o*m)*A,t[15]=(a*u*s-h*o*s+h*n*c-e*u*c-a*n*d+e*o*d)*A,this}scale(t){let e=this.elements,n=t.x,s=t.y,r=t.z;return e[0]*=n,e[4]*=s,e[8]*=r,e[1]*=n,e[5]*=s,e[9]*=r,e[2]*=n,e[6]*=s,e[10]*=r,e[3]*=n,e[7]*=s,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],n=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],s=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,n,s))}makeTranslation(t,e,n){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,n,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),n=Math.sin(t);return this.set(1,0,0,0,0,e,-n,0,0,n,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,0,n,0,0,1,0,0,-n,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,0,n,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let n=Math.cos(e),s=Math.sin(e),r=1-n,a=t.x,o=t.y,c=t.z,l=r*a,h=r*o;return this.set(l*a+n,l*o-s*c,l*c+s*o,0,l*o+s*c,h*o+n,h*c-s*a,0,l*c-s*o,h*c+s*a,r*c*c+n,0,0,0,0,1),this}makeScale(t,e,n){return this.set(t,0,0,0,0,e,0,0,0,0,n,0,0,0,0,1),this}makeShear(t,e,n,s,r,a){return this.set(1,n,r,0,t,1,a,0,e,s,1,0,0,0,0,1),this}compose(t,e,n){let s=this.elements,r=e._x,a=e._y,o=e._z,c=e._w,l=r+r,h=a+a,u=o+o,d=r*l,f=r*h,g=r*u,x=a*h,m=a*u,p=o*u,w=c*l,_=c*h,v=c*u,y=n.x,E=n.y,A=n.z;return s[0]=(1-(x+p))*y,s[1]=(f+v)*y,s[2]=(g-_)*y,s[3]=0,s[4]=(f-v)*E,s[5]=(1-(d+p))*E,s[6]=(m+w)*E,s[7]=0,s[8]=(g+_)*A,s[9]=(m-w)*A,s[10]=(1-(d+x))*A,s[11]=0,s[12]=t.x,s[13]=t.y,s[14]=t.z,s[15]=1,this}decompose(t,e,n){let s=this.elements,r=Cs.set(s[0],s[1],s[2]).length(),a=Cs.set(s[4],s[5],s[6]).length(),o=Cs.set(s[8],s[9],s[10]).length();this.determinant()<0&&(r=-r),t.x=s[12],t.y=s[13],t.z=s[14],Un.copy(this);let l=1/r,h=1/a,u=1/o;return Un.elements[0]*=l,Un.elements[1]*=l,Un.elements[2]*=l,Un.elements[4]*=h,Un.elements[5]*=h,Un.elements[6]*=h,Un.elements[8]*=u,Un.elements[9]*=u,Un.elements[10]*=u,e.setFromRotationMatrix(Un),n.x=r,n.y=a,n.z=o,this}makePerspective(t,e,n,s,r,a,o=On,c=!1){let l=this.elements,h=2*r/(e-t),u=2*r/(n-s),d=(e+t)/(e-t),f=(n+s)/(n-s),g,x;if(c)g=r/(a-r),x=a*r/(a-r);else if(o===On)g=-(a+r)/(a-r),x=-2*a*r/(a-r);else if(o===xr)g=-a/(a-r),x=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return l[0]=h,l[4]=0,l[8]=d,l[12]=0,l[1]=0,l[5]=u,l[9]=f,l[13]=0,l[2]=0,l[6]=0,l[10]=g,l[14]=x,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(t,e,n,s,r,a,o=On,c=!1){let l=this.elements,h=2/(e-t),u=2/(n-s),d=-(e+t)/(e-t),f=-(n+s)/(n-s),g,x;if(c)g=1/(a-r),x=a/(a-r);else if(o===On)g=-2/(a-r),x=-(a+r)/(a-r);else if(o===xr)g=-1/(a-r),x=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return l[0]=h,l[4]=0,l[8]=0,l[12]=d,l[1]=0,l[5]=u,l[9]=0,l[13]=f,l[2]=0,l[6]=0,l[10]=g,l[14]=x,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<16;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<16;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t[e+9]=n[9],t[e+10]=n[10],t[e+11]=n[11],t[e+12]=n[12],t[e+13]=n[13],t[e+14]=n[14],t[e+15]=n[15],t}},Cs=new G,Un=new Wt,Kd=new G(0,0,0),Jd=new G(1,1,1),Ri=new G,ia=new G,hn=new G,Jc=new Wt,Qc=new Oe,dn=class i{constructor(t=0,e=0,n=0,s=i.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=n,this._order=s}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,n,s=this._order){return this._x=t,this._y=e,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,n=!0){let s=t.elements,r=s[0],a=s[4],o=s[8],c=s[1],l=s[5],h=s[9],u=s[2],d=s[6],f=s[10];switch(e){case"XYZ":this._y=Math.asin(Qt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(d,l),this._z=0);break;case"YXZ":this._x=Math.asin(-Qt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(c,l)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(Qt(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,l)):(this._y=0,this._z=Math.atan2(c,r));break;case"ZYX":this._y=Math.asin(-Qt(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(c,r)):(this._x=0,this._z=Math.atan2(-a,l));break;case"YZX":this._z=Math.asin(Qt(c,-1,1)),Math.abs(c)<.9999999?(this._x=Math.atan2(-h,l),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(o,f));break;case"XZY":this._z=Math.asin(-Qt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,l),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,n===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,n){return Jc.makeRotationFromQuaternion(t),this.setFromRotationMatrix(Jc,e,n)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return Qc.setFromEuler(this),this.setFromQuaternion(Qc,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};dn.DEFAULT_ORDER="XYZ";var yr=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},Qd=0,jc=new G,Rs=new Oe,ci=new Wt,sa=new G,dr=new G,jd=new G,tf=new Oe,th=new G(1,0,0),eh=new G(0,1,0),nh=new G(0,0,1),ih={type:"added"},ef={type:"removed"},Ps={type:"childadded",child:null},bl={type:"childremoved",child:null},bn=class i extends gi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Qd++}),this.uuid=Dr(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let t=new G,e=new dn,n=new Oe,s=new G(1,1,1);function r(){n.setFromEuler(e,!1)}function a(){e.setFromQuaternion(n,void 0,!1)}e._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new Wt},normalMatrix:{value:new Xt}}),this.matrix=new Wt,this.matrixWorld=new Wt,this.matrixAutoUpdate=i.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=i.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new yr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Rs.setFromAxisAngle(t,e),this.quaternion.multiply(Rs),this}rotateOnWorldAxis(t,e){return Rs.setFromAxisAngle(t,e),this.quaternion.premultiply(Rs),this}rotateX(t){return this.rotateOnAxis(th,t)}rotateY(t){return this.rotateOnAxis(eh,t)}rotateZ(t){return this.rotateOnAxis(nh,t)}translateOnAxis(t,e){return jc.copy(t).applyQuaternion(this.quaternion),this.position.add(jc.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(th,t)}translateY(t){return this.translateOnAxis(eh,t)}translateZ(t){return this.translateOnAxis(nh,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(ci.copy(this.matrixWorld).invert())}lookAt(t,e,n){t.isVector3?sa.copy(t):sa.set(t,e,n);let s=this.parent;this.updateWorldMatrix(!0,!1),dr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?ci.lookAt(dr,sa,this.up):ci.lookAt(sa,dr,this.up),this.quaternion.setFromRotationMatrix(ci),s&&(ci.extractRotation(s.matrixWorld),Rs.setFromRotationMatrix(ci),this.quaternion.premultiply(Rs.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(ih),Ps.child=t,this.dispatchEvent(Ps),Ps.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(ef),bl.child=t,this.dispatchEvent(bl),bl.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),ci.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),ci.multiply(t.parent.matrixWorld)),t.applyMatrix4(ci),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(ih),Ps.child=t,this.dispatchEvent(Ps),Ps.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let n=0,s=this.children.length;n<s;n++){let a=this.children[n].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,n=[]){this[t]===e&&n.push(this);let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(t,e,n);return n}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(dr,t,jd),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(dr,tf,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}traverse(t){t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].updateMatrixWorld(t)}updateWorldMatrix(t,e){let n=this.parent;if(t===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),e===!0){let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].updateWorldMatrix(!1,!0)}}toJSON(t){let e=t===void 0||typeof t=="string",n={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,this.name!==""&&(s.name=this.name),this.castShadow===!0&&(s.castShadow=!0),this.receiveShadow===!0&&(s.receiveShadow=!0),this.visible===!1&&(s.visible=!1),this.frustumCulled===!1&&(s.frustumCulled=!1),this.renderOrder!==0&&(s.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(s.matrixAutoUpdate=!1),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(t),s.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,c){return o[c.uuid]===void 0&&(o[c.uuid]=c.toJSON(t)),c.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let c=o.shapes;if(Array.isArray(c))for(let l=0,h=c.length;l<h;l++){let u=c[l];r(t.shapes,u)}else r(t.shapes,c)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let c=0,l=this.material.length;c<l;c++)o.push(r(t.materials,this.material[c]));s.material=o}else s.material=r(t.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let c=this.animations[o];s.animations.push(r(t.animations,c))}}if(e){let o=a(t.geometries),c=a(t.materials),l=a(t.textures),h=a(t.images),u=a(t.shapes),d=a(t.skeletons),f=a(t.animations),g=a(t.nodes);o.length>0&&(n.geometries=o),c.length>0&&(n.materials=c),l.length>0&&(n.textures=l),h.length>0&&(n.images=h),u.length>0&&(n.shapes=u),d.length>0&&(n.skeletons=d),f.length>0&&(n.animations=f),g.length>0&&(n.nodes=g)}return n.object=s,n;function a(o){let c=[];for(let l in o){let h=o[l];delete h.metadata,c.push(h)}return c}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let n=0;n<t.children.length;n++){let s=t.children[n];this.add(s.clone())}return this}};bn.DEFAULT_UP=new G(0,1,0);bn.DEFAULT_MATRIX_AUTO_UPDATE=!0;bn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var Fn=new G,hi=new G,wl=new G,ui=new G,Is=new G,Ns=new G,sh=new G,Tl=new G,El=new G,Al=new G,Cl=new re,Rl=new re,Pl=new re,Ni=class i{constructor(t=new G,e=new G,n=new G){this.a=t,this.b=e,this.c=n}static getNormal(t,e,n,s){s.subVectors(n,e),Fn.subVectors(t,e),s.cross(Fn);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(t,e,n,s,r){Fn.subVectors(s,e),hi.subVectors(n,e),wl.subVectors(t,e);let a=Fn.dot(Fn),o=Fn.dot(hi),c=Fn.dot(wl),l=hi.dot(hi),h=hi.dot(wl),u=a*l-o*o;if(u===0)return r.set(0,0,0),null;let d=1/u,f=(l*c-o*h)*d,g=(a*h-o*c)*d;return r.set(1-f-g,g,f)}static containsPoint(t,e,n,s){return this.getBarycoord(t,e,n,s,ui)===null?!1:ui.x>=0&&ui.y>=0&&ui.x+ui.y<=1}static getInterpolation(t,e,n,s,r,a,o,c){return this.getBarycoord(t,e,n,s,ui)===null?(c.x=0,c.y=0,"z"in c&&(c.z=0),"w"in c&&(c.w=0),null):(c.setScalar(0),c.addScaledVector(r,ui.x),c.addScaledVector(a,ui.y),c.addScaledVector(o,ui.z),c)}static getInterpolatedAttribute(t,e,n,s,r,a){return Cl.setScalar(0),Rl.setScalar(0),Pl.setScalar(0),Cl.fromBufferAttribute(t,e),Rl.fromBufferAttribute(t,n),Pl.fromBufferAttribute(t,s),a.setScalar(0),a.addScaledVector(Cl,r.x),a.addScaledVector(Rl,r.y),a.addScaledVector(Pl,r.z),a}static isFrontFacing(t,e,n,s){return Fn.subVectors(n,e),hi.subVectors(t,e),Fn.cross(hi).dot(s)<0}set(t,e,n){return this.a.copy(t),this.b.copy(e),this.c.copy(n),this}setFromPointsAndIndices(t,e,n,s){return this.a.copy(t[e]),this.b.copy(t[n]),this.c.copy(t[s]),this}setFromAttributeAndIndices(t,e,n,s){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,n),this.c.fromBufferAttribute(t,s),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return Fn.subVectors(this.c,this.b),hi.subVectors(this.a,this.b),Fn.cross(hi).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return i.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return i.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,n,s,r){return i.getInterpolation(t,this.a,this.b,this.c,e,n,s,r)}containsPoint(t){return i.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return i.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let n=this.a,s=this.b,r=this.c,a,o;Is.subVectors(s,n),Ns.subVectors(r,n),Tl.subVectors(t,n);let c=Is.dot(Tl),l=Ns.dot(Tl);if(c<=0&&l<=0)return e.copy(n);El.subVectors(t,s);let h=Is.dot(El),u=Ns.dot(El);if(h>=0&&u<=h)return e.copy(s);let d=c*u-h*l;if(d<=0&&c>=0&&h<=0)return a=c/(c-h),e.copy(n).addScaledVector(Is,a);Al.subVectors(t,r);let f=Is.dot(Al),g=Ns.dot(Al);if(g>=0&&f<=g)return e.copy(r);let x=f*l-c*g;if(x<=0&&l>=0&&g<=0)return o=l/(l-g),e.copy(n).addScaledVector(Ns,o);let m=h*g-f*u;if(m<=0&&u-h>=0&&f-g>=0)return sh.subVectors(r,s),o=(u-h)/(u-h+(f-g)),e.copy(s).addScaledVector(sh,o);let p=1/(m+x+d);return a=x*p,o=d*p,e.copy(n).addScaledVector(Is,a).addScaledVector(Ns,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},jh={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Pi={h:0,s:0,l:0},ra={h:0,s:0,l:0};function Il(i,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?i+(t-i)*6*e:e<1/2?t:e<2/3?i+(t-i)*6*(2/3-e):i}var ee=class{constructor(t,e,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,n)}set(t,e,n){if(e===void 0&&n===void 0){let s=t;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(t,e,n);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=Ye){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,ie.colorSpaceToWorking(this,e),this}setRGB(t,e,n,s=ie.workingColorSpace){return this.r=t,this.g=e,this.b=n,ie.colorSpaceToWorking(this,s),this}setHSL(t,e,n,s=ie.workingColorSpace){if(t=Xd(t,1),e=Qt(e,0,1),n=Qt(n,0,1),e===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+e):n+e-n*e,a=2*n-r;this.r=Il(a,r,t+1/3),this.g=Il(a,r,t),this.b=Il(a,r,t-1/3)}return ie.colorSpaceToWorking(this,s),this}setStyle(t,e=Ye){function n(r){r!==void 0&&parseFloat(r)<1&&console.warn("THREE.Color: Alpha component of "+t+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,e);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:console.warn("THREE.Color: Unknown color model "+t)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);console.warn("THREE.Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=Ye){let n=jh[t.toLowerCase()];return n!==void 0?this.setHex(n,e):console.warn("THREE.Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=di(t.r),this.g=di(t.g),this.b=di(t.b),this}copyLinearToSRGB(t){return this.r=zs(t.r),this.g=zs(t.g),this.b=zs(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=Ye){return ie.workingToColorSpace(qe.copy(this),t),Math.round(Qt(qe.r*255,0,255))*65536+Math.round(Qt(qe.g*255,0,255))*256+Math.round(Qt(qe.b*255,0,255))}getHexString(t=Ye){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=ie.workingColorSpace){ie.workingToColorSpace(qe.copy(this),e);let n=qe.r,s=qe.g,r=qe.b,a=Math.max(n,s,r),o=Math.min(n,s,r),c,l,h=(o+a)/2;if(o===a)c=0,l=0;else{let u=a-o;switch(l=h<=.5?u/(a+o):u/(2-a-o),a){case n:c=(s-r)/u+(s<r?6:0);break;case s:c=(r-n)/u+2;break;case r:c=(n-s)/u+4;break}c/=6}return t.h=c,t.s=l,t.l=h,t}getRGB(t,e=ie.workingColorSpace){return ie.workingToColorSpace(qe.copy(this),e),t.r=qe.r,t.g=qe.g,t.b=qe.b,t}getStyle(t=Ye){ie.workingToColorSpace(qe.copy(this),t);let e=qe.r,n=qe.g,s=qe.b;return t!==Ye?`color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(t,e,n){return this.getHSL(Pi),this.setHSL(Pi.h+t,Pi.s+e,Pi.l+n)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,n){return this.r=t.r+(e.r-t.r)*n,this.g=t.g+(e.g-t.g)*n,this.b=t.b+(e.b-t.b)*n,this}lerpHSL(t,e){this.getHSL(Pi),t.getHSL(ra);let n=fl(Pi.h,ra.h,e),s=fl(Pi.s,ra.s,e),r=fl(Pi.l,ra.l,e);return this.setHSL(n,s,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,n=this.g,s=this.b,r=t.elements;return this.r=r[0]*e+r[3]*n+r[6]*s,this.g=r[1]*e+r[4]*n+r[7]*s,this.b=r[2]*e+r[5]*n+r[8]*s,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},qe=new ee;ee.NAMES=jh;var nf=0,as=class extends gi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:nf++}),this.uuid=Dr(),this.name="",this.type="Material",this.blending=fi,this.side=Bn,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=_a,this.blendDst=ya,this.blendEquation=Li,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new ee(0,0,0),this.blendAlpha=0,this.depthFunc=ss,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Vl,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=is,this.stencilZFail=is,this.stencilZPass=is,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let n=t[e];if(n===void 0){console.warn(`THREE.Material: parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){console.warn(`THREE.Material: '${e}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(t).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(t).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(t).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(t).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(t).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.shadowSide!==null&&(n.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),this.blending!==fi&&(n.blending=this.blending),this.side!==Bn&&(n.side=this.side),this.vertexColors===!0&&(n.vertexColors=!0),this.opacity<1&&(n.opacity=this.opacity),this.transparent===!0&&(n.transparent=!0),this.blendSrc!==_a&&(n.blendSrc=this.blendSrc),this.blendDst!==ya&&(n.blendDst=this.blendDst),this.blendEquation!==Li&&(n.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(n.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(n.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(n.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(n.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(n.blendAlpha=this.blendAlpha),this.depthFunc!==ss&&(n.depthFunc=this.depthFunc),this.depthTest===!1&&(n.depthTest=this.depthTest),this.depthWrite===!1&&(n.depthWrite=this.depthWrite),this.colorWrite===!1&&(n.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(n.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==Vl&&(n.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(n.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(n.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==is&&(n.stencilFail=this.stencilFail),this.stencilZFail!==is&&(n.stencilZFail=this.stencilZFail),this.stencilZPass!==is&&(n.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(n.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(n.rotation=this.rotation),this.polygonOffset===!0&&(n.polygonOffset=!0),this.polygonOffsetFactor!==0&&(n.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(n.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(n.linewidth=this.linewidth),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.dithering===!0&&(n.dithering=!0),this.alphaTest>0&&(n.alphaTest=this.alphaTest),this.alphaHash===!0&&(n.alphaHash=!0),this.alphaToCoverage===!0&&(n.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(n.premultipliedAlpha=!0),this.forceSinglePass===!0&&(n.forceSinglePass=!0),this.wireframe===!0&&(n.wireframe=!0),this.wireframeLinewidth>1&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(n.flatShading=!0),this.visible===!1&&(n.visible=!1),this.toneMapped===!1&&(n.toneMapped=!1),this.fog===!1&&(n.fog=!1),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){let a=[];for(let o in r){let c=r[o];delete c.metadata,a.push(c)}return a}if(e){let r=s(t.textures),a=s(t.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,n=null;if(e!==null){let s=e.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=e[r].clone()}return this.clippingPlanes=n,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}},Mr=class extends as{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new ee(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new dn,this.combine=$l,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}};var Ce=new G,aa=new Yt,sf=0,te=class{constructor(t,e,n=!1){if(Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:sf++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=n,this.usage=Hl,this.updateRanges=[],this.gpuType=tn,this.version=0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this}copyAt(t,e,n){t*=this.itemSize,n*=e.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[t+s]=e.array[n+s];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,n=this.count;e<n;e++)aa.fromBufferAttribute(this,e),aa.applyMatrix3(t),this.setXY(e,aa.x,aa.y);else if(this.itemSize===3)for(let e=0,n=this.count;e<n;e++)Ce.fromBufferAttribute(this,e),Ce.applyMatrix3(t),this.setXYZ(e,Ce.x,Ce.y,Ce.z);return this}applyMatrix4(t){for(let e=0,n=this.count;e<n;e++)Ce.fromBufferAttribute(this,e),Ce.applyMatrix4(t),this.setXYZ(e,Ce.x,Ce.y,Ce.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)Ce.fromBufferAttribute(this,e),Ce.applyNormalMatrix(t),this.setXYZ(e,Ce.x,Ce.y,Ce.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)Ce.fromBufferAttribute(this,e),Ce.transformDirection(t),this.setXYZ(e,Ce.x,Ce.y,Ce.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let n=this.array[t*this.itemSize+e];return this.normalized&&(n=cr(n,this.array)),n}setComponent(t,e,n){return this.normalized&&(n=sn(n,this.array)),this.array[t*this.itemSize+e]=n,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=cr(e,this.array)),e}setX(t,e){return this.normalized&&(e=sn(e,this.array)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=cr(e,this.array)),e}setY(t,e){return this.normalized&&(e=sn(e,this.array)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=cr(e,this.array)),e}setZ(t,e){return this.normalized&&(e=sn(e,this.array)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=cr(e,this.array)),e}setW(t,e){return this.normalized&&(e=sn(e,this.array)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=sn(e,this.array),n=sn(n,this.array)),this.array[t+0]=e,this.array[t+1]=n,this}setXYZ(t,e,n,s){return t*=this.itemSize,this.normalized&&(e=sn(e,this.array),n=sn(n,this.array),s=sn(s,this.array)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this}setXYZW(t,e,n,s,r){return t*=this.itemSize,this.normalized&&(e=sn(e,this.array),n=sn(n,this.array),s=sn(s,this.array),r=sn(r,this.array)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(t.name=this.name),this.usage!==Hl&&(t.usage=this.usage),t}};var Di=class extends te{constructor(t,e,n){super(new Uint16Array(t),e,n)}};var Sr=class extends te{constructor(t,e,n){super(new Uint32Array(t),e,n)}};var Ht=class extends te{constructor(t,e,n){super(new Float32Array(t),e,n)}},rf=0,Sn=new Wt,Nl=new bn,Ls=new G,un=new $e,fr=new $e,Fe=new G,ue=class i extends gi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:rf++}),this.uuid=Dr(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(sc(t)?Sr:Di)(t,1):this.index=t,this}setIndirect(t){return this.indirect=t,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,n=0){this.groups.push({start:t,count:e,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new Xt().getNormalMatrix(t);n.applyNormalMatrix(r),n.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(t),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(t){return Sn.makeRotationFromQuaternion(t),this.applyMatrix4(Sn),this}rotateX(t){return Sn.makeRotationX(t),this.applyMatrix4(Sn),this}rotateY(t){return Sn.makeRotationY(t),this.applyMatrix4(Sn),this}rotateZ(t){return Sn.makeRotationZ(t),this.applyMatrix4(Sn),this}translate(t,e,n){return Sn.makeTranslation(t,e,n),this.applyMatrix4(Sn),this}scale(t,e,n){return Sn.makeScale(t,e,n),this.applyMatrix4(Sn),this}lookAt(t){return Nl.lookAt(t),Nl.updateMatrix(),this.applyMatrix4(Nl.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Ls).negate(),this.translate(Ls.x,Ls.y,Ls.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let n=[];for(let s=0,r=t.length;s<r;s++){let a=t[s];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Ht(n,3))}else{let n=Math.min(t.length,e.count);for(let s=0;s<n;s++){let r=t[s];e.setXYZ(s,r.x,r.y,r.z||0)}t.length>e.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new $e);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new G(-1/0,-1/0,-1/0),new G(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let n=0,s=e.length;n<s;n++){let r=e[n];un.setFromBufferAttribute(r),this.morphTargetsRelative?(Fe.addVectors(this.boundingBox.min,un.min),this.boundingBox.expandByPoint(Fe),Fe.addVectors(this.boundingBox.max,un.max),this.boundingBox.expandByPoint(Fe)):(this.boundingBox.expandByPoint(un.min),this.boundingBox.expandByPoint(un.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new rn);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new G,1/0);return}if(t){let n=this.boundingSphere.center;if(un.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];fr.setFromBufferAttribute(o),this.morphTargetsRelative?(Fe.addVectors(un.min,fr.min),un.expandByPoint(Fe),Fe.addVectors(un.max,fr.max),un.expandByPoint(Fe)):(un.expandByPoint(fr.min),un.expandByPoint(fr.max))}un.getCenter(n);let s=0;for(let r=0,a=t.count;r<a;r++)Fe.fromBufferAttribute(t,r),s=Math.max(s,n.distanceToSquared(Fe));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],c=this.morphTargetsRelative;for(let l=0,h=o.count;l<h;l++)Fe.fromBufferAttribute(o,l),c&&(Ls.fromBufferAttribute(t,l),Fe.add(Ls)),s=Math.max(s,n.distanceToSquared(Fe))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=e.position,s=e.normal,r=e.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new te(new Float32Array(4*n.count),4));let a=this.getAttribute("tangent"),o=[],c=[];for(let P=0;P<n.count;P++)o[P]=new G,c[P]=new G;let l=new G,h=new G,u=new G,d=new Yt,f=new Yt,g=new Yt,x=new G,m=new G;function p(P,S,b){l.fromBufferAttribute(n,P),h.fromBufferAttribute(n,S),u.fromBufferAttribute(n,b),d.fromBufferAttribute(r,P),f.fromBufferAttribute(r,S),g.fromBufferAttribute(r,b),h.sub(l),u.sub(l),f.sub(d),g.sub(d);let R=1/(f.x*g.y-g.x*f.y);isFinite(R)&&(x.copy(h).multiplyScalar(g.y).addScaledVector(u,-f.y).multiplyScalar(R),m.copy(u).multiplyScalar(f.x).addScaledVector(h,-g.x).multiplyScalar(R),o[P].add(x),o[S].add(x),o[b].add(x),c[P].add(m),c[S].add(m),c[b].add(m))}let w=this.groups;w.length===0&&(w=[{start:0,count:t.count}]);for(let P=0,S=w.length;P<S;++P){let b=w[P],R=b.start,L=b.count;for(let D=R,I=R+L;D<I;D+=3)p(t.getX(D+0),t.getX(D+1),t.getX(D+2))}let _=new G,v=new G,y=new G,E=new G;function A(P){y.fromBufferAttribute(s,P),E.copy(y);let S=o[P];_.copy(S),_.sub(y.multiplyScalar(y.dot(S))).normalize(),v.crossVectors(E,S);let R=v.dot(c[P])<0?-1:1;a.setXYZW(P,_.x,_.y,_.z,R)}for(let P=0,S=w.length;P<S;++P){let b=w[P],R=b.start,L=b.count;for(let D=R,I=R+L;D<I;D+=3)A(t.getX(D+0)),A(t.getX(D+1)),A(t.getX(D+2))}}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let n=this.getAttribute("normal");if(n===void 0)n=new te(new Float32Array(e.count*3),3),this.setAttribute("normal",n);else for(let d=0,f=n.count;d<f;d++)n.setXYZ(d,0,0,0);let s=new G,r=new G,a=new G,o=new G,c=new G,l=new G,h=new G,u=new G;if(t)for(let d=0,f=t.count;d<f;d+=3){let g=t.getX(d+0),x=t.getX(d+1),m=t.getX(d+2);s.fromBufferAttribute(e,g),r.fromBufferAttribute(e,x),a.fromBufferAttribute(e,m),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),o.fromBufferAttribute(n,g),c.fromBufferAttribute(n,x),l.fromBufferAttribute(n,m),o.add(h),c.add(h),l.add(h),n.setXYZ(g,o.x,o.y,o.z),n.setXYZ(x,c.x,c.y,c.z),n.setXYZ(m,l.x,l.y,l.z)}else for(let d=0,f=e.count;d<f;d+=3)s.fromBufferAttribute(e,d+0),r.fromBufferAttribute(e,d+1),a.fromBufferAttribute(e,d+2),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),n.setXYZ(d+0,h.x,h.y,h.z),n.setXYZ(d+1,h.x,h.y,h.z),n.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,n=t.count;e<n;e++)Fe.fromBufferAttribute(t,e),Fe.normalize(),t.setXYZ(e,Fe.x,Fe.y,Fe.z)}toNonIndexed(){function t(o,c){let l=o.array,h=o.itemSize,u=o.normalized,d=new l.constructor(c.length*h),f=0,g=0;for(let x=0,m=c.length;x<m;x++){o.isInterleavedBufferAttribute?f=c[x]*o.data.stride+o.offset:f=c[x]*h;for(let p=0;p<h;p++)d[g++]=l[f++]}return new te(d,h,u)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new i,n=this.index.array,s=this.attributes;for(let o in s){let c=s[o],l=t(c,n);e.setAttribute(o,l)}let r=this.morphAttributes;for(let o in r){let c=[],l=r[o];for(let h=0,u=l.length;h<u;h++){let d=l[h],f=t(d,n);c.push(f)}e.morphAttributes[o]=c}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,c=a.length;o<c;o++){let l=a[o];e.addGroup(l.start,l.count,l.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.type,this.name!==""&&(t.name=this.name),Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0){let c=this.parameters;for(let l in c)c[l]!==void 0&&(t[l]=c[l]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let n=this.attributes;for(let c in n){let l=n[c];t.data.attributes[c]=l.toJSON(t.data)}let s={},r=!1;for(let c in this.morphAttributes){let l=this.morphAttributes[c],h=[];for(let u=0,d=l.length;u<d;u++){let f=l[u];h.push(f.toJSON(t.data))}h.length>0&&(s[c]=h,r=!0)}r&&(t.data.morphAttributes=s,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let n=t.index;n!==null&&this.setIndex(n.clone());let s=t.attributes;for(let l in s){let h=s[l];this.setAttribute(l,h.clone(e))}let r=t.morphAttributes;for(let l in r){let h=[],u=r[l];for(let d=0,f=u.length;d<f;d++)h.push(u[d].clone(e));this.morphAttributes[l]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let l=0,h=a.length;l<h;l++){let u=a[l];this.addGroup(u.start,u.count,u.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let c=t.boundingSphere;return c!==null&&(this.boundingSphere=c.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},rh=new Wt,es=new Ea,oa=new rn,ah=new G,la=new G,ca=new G,ha=new G,Ll=new G,ua=new G,oh=new G,da=new G,le=class extends bn{constructor(t=new ue,e=new Mr){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=t.morphTargetInfluences.slice()),t.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary)),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){let n=this.geometry,s=n.attributes.position,r=n.morphAttributes.position,a=n.morphTargetsRelative;e.fromBufferAttribute(s,t);let o=this.morphTargetInfluences;if(r&&o){ua.set(0,0,0);for(let c=0,l=r.length;c<l;c++){let h=o[c],u=r[c];h!==0&&(Ll.fromBufferAttribute(u,t),a?ua.addScaledVector(Ll,h):ua.addScaledVector(Ll.sub(e),h))}e.add(ua)}return e}raycast(t,e){let n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),oa.copy(n.boundingSphere),oa.applyMatrix4(r),es.copy(t.ray).recast(t.near),!(oa.containsPoint(es.origin)===!1&&(es.intersectSphere(oa,ah)===null||es.origin.distanceToSquared(ah)>(t.far-t.near)**2))&&(rh.copy(r).invert(),es.copy(t.ray).applyMatrix4(rh),!(n.boundingBox!==null&&es.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(t,e,es)))}_computeIntersections(t,e,n){let s,r=this.geometry,a=this.material,o=r.index,c=r.attributes.position,l=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,d=r.groups,f=r.drawRange;if(o!==null)if(Array.isArray(a))for(let g=0,x=d.length;g<x;g++){let m=d[g],p=a[m.materialIndex],w=Math.max(m.start,f.start),_=Math.min(o.count,Math.min(m.start+m.count,f.start+f.count));for(let v=w,y=_;v<y;v+=3){let E=o.getX(v),A=o.getX(v+1),P=o.getX(v+2);s=fa(this,p,t,n,l,h,u,E,A,P),s&&(s.faceIndex=Math.floor(v/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{let g=Math.max(0,f.start),x=Math.min(o.count,f.start+f.count);for(let m=g,p=x;m<p;m+=3){let w=o.getX(m),_=o.getX(m+1),v=o.getX(m+2);s=fa(this,a,t,n,l,h,u,w,_,v),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}else if(c!==void 0)if(Array.isArray(a))for(let g=0,x=d.length;g<x;g++){let m=d[g],p=a[m.materialIndex],w=Math.max(m.start,f.start),_=Math.min(c.count,Math.min(m.start+m.count,f.start+f.count));for(let v=w,y=_;v<y;v+=3){let E=v,A=v+1,P=v+2;s=fa(this,p,t,n,l,h,u,E,A,P),s&&(s.faceIndex=Math.floor(v/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{let g=Math.max(0,f.start),x=Math.min(c.count,f.start+f.count);for(let m=g,p=x;m<p;m+=3){let w=m,_=m+1,v=m+2;s=fa(this,a,t,n,l,h,u,w,_,v),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}}};function af(i,t,e,n,s,r,a,o){let c;if(t.side===He?c=n.intersectTriangle(a,r,s,!0,o):c=n.intersectTriangle(s,r,a,t.side===Bn,o),c===null)return null;da.copy(o),da.applyMatrix4(i.matrixWorld);let l=e.ray.origin.distanceTo(da);return l<e.near||l>e.far?null:{distance:l,point:da.clone(),object:i}}function fa(i,t,e,n,s,r,a,o,c,l){i.getVertexPosition(o,la),i.getVertexPosition(c,ca),i.getVertexPosition(l,ha);let h=af(i,t,e,n,la,ca,ha,oh);if(h){let u=new G;Ni.getBarycoord(oh,la,ca,ha,u),s&&(h.uv=Ni.getInterpolatedAttribute(s,o,c,l,u,new Yt)),r&&(h.uv1=Ni.getInterpolatedAttribute(r,o,c,l,u,new Yt)),a&&(h.normal=Ni.getInterpolatedAttribute(a,o,c,l,u,new G),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let d={a:o,b:c,c:l,normal:new G,materialIndex:0};Ni.getNormal(la,ca,ha,d.normal),h.face=d,h.barycoord=u}return h}var Ui=class i extends ue{constructor(t=1,e=1,n=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:n,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let c=[],l=[],h=[],u=[],d=0,f=0;g("z","y","x",-1,-1,n,e,t,a,r,0),g("z","y","x",1,-1,n,e,-t,a,r,1),g("x","z","y",1,1,t,n,e,s,a,2),g("x","z","y",1,-1,t,n,-e,s,a,3),g("x","y","z",1,-1,t,e,n,s,r,4),g("x","y","z",-1,-1,t,e,-n,s,r,5),this.setIndex(c),this.setAttribute("position",new Ht(l,3)),this.setAttribute("normal",new Ht(h,3)),this.setAttribute("uv",new Ht(u,2));function g(x,m,p,w,_,v,y,E,A,P,S){let b=v/A,R=y/P,L=v/2,D=y/2,I=E/2,N=A+1,O=P+1,X=0,B=0,Q=new G;for(let j=0;j<O;j++){let st=j*R-D;for(let pt=0;pt<N;pt++){let Rt=pt*b-L;Q[x]=Rt*w,Q[m]=st*_,Q[p]=I,l.push(Q.x,Q.y,Q.z),Q[x]=0,Q[m]=0,Q[p]=E>0?1:-1,h.push(Q.x,Q.y,Q.z),u.push(pt/A),u.push(1-j/P),X+=1}}for(let j=0;j<P;j++)for(let st=0;st<A;st++){let pt=d+st+N*j,Rt=d+st+N*(j+1),Pt=d+(st+1)+N*(j+1),kt=d+(st+1)+N*j;c.push(pt,Rt,kt),c.push(Rt,Pt,kt),B+=6}o.addGroup(f,B,S),f+=B,d+=X}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}};function ds(i){let t={};for(let e in i){t[e]={};for(let n in i[e]){let s=i[e][n];s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)?s.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][n]=null):t[e][n]=s.clone():Array.isArray(s)?t[e][n]=s.slice():t[e][n]=s}}return t}function Ke(i){let t={};for(let e=0;e<i.length;e++){let n=ds(i[e]);for(let s in n)t[s]=n[s]}return t}function of(i){let t=[];for(let e=0;e<i.length;e++)t.push(i[e].clone());return t}function rc(i){let t=i.getRenderTarget();return t===null?i.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:ie.workingColorSpace}var tu={clone:ds,merge:Ke},lf=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,cf=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Re=class extends as{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=lf,this.fragmentShader=cf,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=ds(t.uniforms),this.uniformsGroups=of(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?e.uniforms[s]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[s]={type:"m4",value:a.toArray()}:e.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let n={};for(let s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(e.extensions=n),e}},os=class extends bn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Wt,this.projectionMatrix=new Wt,this.projectionMatrixInverse=new Wt,this.coordinateSystem=On,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(t,e){super.updateWorldMatrix(t,e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},Ii=new G,lh=new Yt,ch=new Yt,ke=class extends os{constructor(t=50,e=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=ba*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(dl*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return ba*2*Math.atan(Math.tan(dl*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,n){Ii.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(Ii.x,Ii.y).multiplyScalar(-t/Ii.z),Ii.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Ii.x,Ii.y).multiplyScalar(-t/Ii.z)}getViewSize(t,e){return this.getViewBounds(t,lh,ch),e.subVectors(ch,lh)}setViewOffset(t,e,n,s,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(dl*.5*this.fov)/this.zoom,n=2*e,s=this.aspect*n,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let c=a.fullWidth,l=a.fullHeight;r+=a.offsetX*s/c,e-=a.offsetY*n/l,s*=a.width/c,n*=a.height/l}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,e,e-n,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}},Ds=-90,Us=1,Aa=class extends bn{constructor(t,e,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new ke(Ds,Us,t,e);s.layers=this.layers,this.add(s);let r=new ke(Ds,Us,t,e);r.layers=this.layers,this.add(r);let a=new ke(Ds,Us,t,e);a.layers=this.layers,this.add(a);let o=new ke(Ds,Us,t,e);o.layers=this.layers,this.add(o);let c=new ke(Ds,Us,t,e);c.layers=this.layers,this.add(c);let l=new ke(Ds,Us,t,e);l.layers=this.layers,this.add(l)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[n,s,r,a,o,c]=e;for(let l of e)this.remove(l);if(t===On)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),c.up.set(0,1,0),c.lookAt(0,0,-1);else if(t===xr)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),c.up.set(0,-1,0),c.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let l of e)this.add(l),l.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,c,l,h]=this.children,u=t.getRenderTarget(),d=t.getActiveCubeFace(),f=t.getActiveMipmapLevel(),g=t.xr.enabled;t.xr.enabled=!1;let x=n.texture.generateMipmaps;n.texture.generateMipmaps=!1,t.setRenderTarget(n,0,s),t.render(e,r),t.setRenderTarget(n,1,s),t.render(e,a),t.setRenderTarget(n,2,s),t.render(e,o),t.setRenderTarget(n,3,s),t.render(e,c),t.setRenderTarget(n,4,s),t.render(e,l),n.texture.generateMipmaps=x,t.setRenderTarget(n,5,s),t.render(e,h),t.setRenderTarget(u,d,f),t.xr.enabled=g,n.texture.needsPMREMUpdate=!0}},br=class extends Ve{constructor(t=[],e=cs,n,s,r,a,o,c,l,h){super(t,e,n,s,r,a,o,c,l,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},Ca=class extends Ze{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let n={width:t,height:t,depth:1},s=[n,n,n,n,n,n];this.texture=new br(s),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new Ui(5,5,5),r=new Re({name:"CubemapFromEquirect",uniforms:ds(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:He,blending:yi});r.uniforms.tEquirect.value=e;let a=new le(s,r),o=e.minFilter;return e.minFilter===Tn&&(e.minFilter=ye),new Aa(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,n=!0,s=!0){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,n,s);t.setRenderTarget(r)}},ze=class extends bn{constructor(){super(),this.isGroup=!0,this.type="Group"}},hf={type:"move"},Hs=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new ze,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new ze,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new G,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new G),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new ze,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new G,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new G),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let n of t.hand.values())this._getHandJoint(e,n)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,n){let s=null,r=null,a=null,o=this._targetRay,c=this._grip,l=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(l&&t.hand){a=!0;for(let x of t.hand.values()){let m=e.getJointPose(x,n),p=this._getHandJoint(l,x);m!==null&&(p.matrix.fromArray(m.transform.matrix),p.matrix.decompose(p.position,p.rotation,p.scale),p.matrixWorldNeedsUpdate=!0,p.jointRadius=m.radius),p.visible=m!==null}let h=l.joints["index-finger-tip"],u=l.joints["thumb-tip"],d=h.position.distanceTo(u.position),f=.02,g=.005;l.inputState.pinching&&d>f+g?(l.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!l.inputState.pinching&&d<=f-g&&(l.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else c!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,n),r!==null&&(c.matrix.fromArray(r.transform.matrix),c.matrix.decompose(c.position,c.rotation,c.scale),c.matrixWorldNeedsUpdate=!0,r.linearVelocity?(c.hasLinearVelocity=!0,c.linearVelocity.copy(r.linearVelocity)):c.hasLinearVelocity=!1,r.angularVelocity?(c.hasAngularVelocity=!0,c.angularVelocity.copy(r.angularVelocity)):c.hasAngularVelocity=!1));o!==null&&(s=e.getPose(t.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(hf)))}return o!==null&&(o.visible=s!==null),c!==null&&(c.visible=r!==null),l!==null&&(l.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let n=new ze;n.matrixAutoUpdate=!1,n.visible=!1,t.joints[e.jointName]=n,t.add(n)}return t.joints[e.jointName]}};var vi=class extends bn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new dn,this.environmentIntensity=1,this.environmentRotation=new dn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),t.background!==null&&(this.background=t.background.clone()),t.environment!==null&&(this.environment=t.environment.clone()),t.fog!==null&&(this.fog=t.fog.clone()),this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),t.overrideMaterial!==null&&(this.overrideMaterial=t.overrideMaterial.clone()),this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(e.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(e.object.backgroundIntensity=this.backgroundIntensity),e.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(e.object.environmentIntensity=this.environmentIntensity),e.object.environmentRotation=this.environmentRotation.toArray(),e}};var wn=class extends Ve{constructor(t=null,e=1,n=1,s,r,a,o,c,l=Pe,h=Pe,u,d){super(null,a,o,c,l,h,s,r,u,d),this.isDataTexture=!0,this.image={data:t,width:e,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var an=class extends te{constructor(t,e,n,s=1){super(t,e,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}},Fs=new Wt,hh=new Wt,pa=[],uh=new $e,uf=new Wt,pr=new le,mr=new rn,Zn=class extends le{constructor(t,e,n){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new an(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<n;s++)this.setMatrixAt(s,uf)}computeBoundingBox(){let t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new $e),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,Fs),uh.copy(t.boundingBox).applyMatrix4(Fs),this.boundingBox.union(uh)}computeBoundingSphere(){let t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new rn),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,Fs),mr.copy(t.boundingSphere).applyMatrix4(Fs),this.boundingSphere.union(mr)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),t.morphTexture!==null&&(this.morphTexture=t.morphTexture.clone()),t.instanceColor!==null&&(this.instanceColor=t.instanceColor.clone()),this.count=t.count,t.boundingBox!==null&&(this.boundingBox=t.boundingBox.clone()),t.boundingSphere!==null&&(this.boundingSphere=t.boundingSphere.clone()),this}getColorAt(t,e){e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){let n=e.morphTargetInfluences,s=this.morphTexture.source.data.data,r=n.length+1,a=t*r+1;for(let o=0;o<n.length;o++)n[o]=s[a+o]}raycast(t,e){let n=this.matrixWorld,s=this.count;if(pr.geometry=this.geometry,pr.material=this.material,pr.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),mr.copy(this.boundingSphere),mr.applyMatrix4(n),t.ray.intersectsSphere(mr)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,Fs),hh.multiplyMatrices(n,Fs),pr.matrixWorld=hh,pr.raycast(t,pa);for(let a=0,o=pa.length;a<o;a++){let c=pa[a];c.instanceId=r,c.object=this,e.push(c)}pa.length=0}}setColorAt(t,e){this.instanceColor===null&&(this.instanceColor=new an(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3)}setMatrixAt(t,e){e.toArray(this.instanceMatrix.array,t*16)}setMorphAt(t,e){let n=e.morphTargetInfluences,s=n.length+1;this.morphTexture===null&&(this.morphTexture=new wn(new Float32Array(s*this.count),s,this.count,Ys,tn));let r=this.morphTexture.source.data.data,a=0;for(let l=0;l<n.length;l++)a+=n[l];let o=this.geometry.morphTargetsRelative?1:1-a,c=s*t;r[c]=o,r.set(n,c+1)}updateMorphTargets(){}dispose(){this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},Dl=new G,df=new G,ff=new Xt,Yn=class{constructor(t=new G(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,n,s){return this.normal.set(t,e,n),this.constant=s,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,n){let s=Dl.subVectors(n,e).cross(df.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(s,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e){let n=t.delta(Dl),s=this.normal.dot(n);if(s===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let r=-(t.start.dot(this.normal)+this.constant)/s;return r<0||r>1?null:e.copy(t.start).addScaledVector(n,r)}intersectsLine(t){let e=this.distanceToPoint(t.start),n=this.distanceToPoint(t.end);return e<0&&n>0||n<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let n=e||ff.getNormalMatrix(t),s=this.coplanarPoint(Dl).applyMatrix4(t),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}},ns=new rn,pf=new Yt(.5,.5),ma=new G,xi=class{constructor(t=new Yn,e=new Yn,n=new Yn,s=new Yn,r=new Yn,a=new Yn){this.planes=[t,e,n,s,r,a]}set(t,e,n,s,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(n),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let n=0;n<6;n++)e[n].copy(t.planes[n]);return this}setFromProjectionMatrix(t,e=On,n=!1){let s=this.planes,r=t.elements,a=r[0],o=r[1],c=r[2],l=r[3],h=r[4],u=r[5],d=r[6],f=r[7],g=r[8],x=r[9],m=r[10],p=r[11],w=r[12],_=r[13],v=r[14],y=r[15];if(s[0].setComponents(l-a,f-h,p-g,y-w).normalize(),s[1].setComponents(l+a,f+h,p+g,y+w).normalize(),s[2].setComponents(l+o,f+u,p+x,y+_).normalize(),s[3].setComponents(l-o,f-u,p-x,y-_).normalize(),n)s[4].setComponents(c,d,m,v).normalize(),s[5].setComponents(l-c,f-d,p-m,y-v).normalize();else if(s[4].setComponents(l-c,f-d,p-m,y-v).normalize(),e===On)s[5].setComponents(l+c,f+d,p+m,y+v).normalize();else if(e===xr)s[5].setComponents(c,d,m,v).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),ns.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),ns.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(ns)}intersectsSprite(t){ns.center.set(0,0,0);let e=pf.distanceTo(t.center);return ns.radius=.7071067811865476+e,ns.applyMatrix4(t.matrixWorld),this.intersectsSphere(ns)}intersectsSphere(t){let e=this.planes,n=t.center,s=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(t){let e=this.planes;for(let n=0;n<6;n++){let s=e[n];if(ma.x=s.normal.x>0?t.max.x:t.min.x,ma.y=s.normal.y>0?t.max.y:t.min.y,ma.z=s.normal.z>0?t.max.z:t.min.z,s.distanceToPoint(ma)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let n=0;n<6;n++)if(e[n].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};var $n=class extends Ve{constructor(t,e,n=pn,s,r,a,o=Pe,c=Pe,l,h=Os,u=1){if(h!==Os&&h!==qs)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:t,height:e,depth:u};super(d,s,r,a,o,c,h,n,l),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new ks(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return this.compareFunction!==null&&(e.compareFunction=this.compareFunction),e}},wr=class extends Ve{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}};var Ra=class i extends ue{constructor(t=[],e=[],n=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:n,detail:s};let r=[],a=[];o(s),l(n),h(),this.setAttribute("position",new Ht(r,3)),this.setAttribute("normal",new Ht(r.slice(),3)),this.setAttribute("uv",new Ht(a,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function o(w){let _=new G,v=new G,y=new G;for(let E=0;E<e.length;E+=3)f(e[E+0],_),f(e[E+1],v),f(e[E+2],y),c(_,v,y,w)}function c(w,_,v,y){let E=y+1,A=[];for(let P=0;P<=E;P++){A[P]=[];let S=w.clone().lerp(v,P/E),b=_.clone().lerp(v,P/E),R=E-P;for(let L=0;L<=R;L++)L===0&&P===E?A[P][L]=S:A[P][L]=S.clone().lerp(b,L/R)}for(let P=0;P<E;P++)for(let S=0;S<2*(E-P)-1;S++){let b=Math.floor(S/2);S%2===0?(d(A[P][b+1]),d(A[P+1][b]),d(A[P][b])):(d(A[P][b+1]),d(A[P+1][b+1]),d(A[P+1][b]))}}function l(w){let _=new G;for(let v=0;v<r.length;v+=3)_.x=r[v+0],_.y=r[v+1],_.z=r[v+2],_.normalize().multiplyScalar(w),r[v+0]=_.x,r[v+1]=_.y,r[v+2]=_.z}function h(){let w=new G;for(let _=0;_<r.length;_+=3){w.x=r[_+0],w.y=r[_+1],w.z=r[_+2];let v=m(w)/2/Math.PI+.5,y=p(w)/Math.PI+.5;a.push(v,1-y)}g(),u()}function u(){for(let w=0;w<a.length;w+=6){let _=a[w+0],v=a[w+2],y=a[w+4],E=Math.max(_,v,y),A=Math.min(_,v,y);E>.9&&A<.1&&(_<.2&&(a[w+0]+=1),v<.2&&(a[w+2]+=1),y<.2&&(a[w+4]+=1))}}function d(w){r.push(w.x,w.y,w.z)}function f(w,_){let v=w*3;_.x=t[v+0],_.y=t[v+1],_.z=t[v+2]}function g(){let w=new G,_=new G,v=new G,y=new G,E=new Yt,A=new Yt,P=new Yt;for(let S=0,b=0;S<r.length;S+=9,b+=6){w.set(r[S+0],r[S+1],r[S+2]),_.set(r[S+3],r[S+4],r[S+5]),v.set(r[S+6],r[S+7],r[S+8]),E.set(a[b+0],a[b+1]),A.set(a[b+2],a[b+3]),P.set(a[b+4],a[b+5]),y.copy(w).add(_).add(v).divideScalar(3);let R=m(y);x(E,b+0,w,R),x(A,b+2,_,R),x(P,b+4,v,R)}}function x(w,_,v,y){y<0&&w.x===1&&(a[_]=w.x-1),v.x===0&&v.z===0&&(a[_]=y/2/Math.PI+.5)}function m(w){return Math.atan2(w.z,-w.x)}function p(w){return Math.atan2(-w.y,Math.sqrt(w.x*w.x+w.z*w.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.vertices,t.indices,t.radius,t.details)}};var Pa=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){console.warn("THREE.Curve: .getPoint() not implemented.")}getPointAt(t,e){let n=this.getUtoTmapping(t);return this.getPoint(n,e)}getPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return e}getSpacedPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPointAt(n/t));return e}getLength(){let t=this.getLengths();return t[t.length-1]}getLengths(t=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===t+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let e=[],n,s=this.getPoint(0),r=0;e.push(0);for(let a=1;a<=t;a++)n=this.getPoint(a/t),r+=n.distanceTo(s),e.push(r),s=n;return this.cacheArcLengths=e,e}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(t,e=null){let n=this.getLengths(),s=0,r=n.length,a;e?a=e:a=t*n[r-1];let o=0,c=r-1,l;for(;o<=c;)if(s=Math.floor(o+(c-o)/2),l=n[s]-a,l<0)o=s+1;else if(l>0)c=s-1;else{c=s;break}if(s=c,n[s]===a)return s/(r-1);let h=n[s],d=n[s+1]-h,f=(a-h)/d;return(s+f)/(r-1)}getTangent(t,e){let s=t-1e-4,r=t+1e-4;s<0&&(s=0),r>1&&(r=1);let a=this.getPoint(s),o=this.getPoint(r),c=e||(a.isVector2?new Yt:new G);return c.copy(o).sub(a).normalize(),c}getTangentAt(t,e){let n=this.getUtoTmapping(t);return this.getTangent(n,e)}computeFrenetFrames(t,e=!1){let n=new G,s=[],r=[],a=[],o=new G,c=new Wt;for(let f=0;f<=t;f++){let g=f/t;s[f]=this.getTangentAt(g,new G)}r[0]=new G,a[0]=new G;let l=Number.MAX_VALUE,h=Math.abs(s[0].x),u=Math.abs(s[0].y),d=Math.abs(s[0].z);h<=l&&(l=h,n.set(1,0,0)),u<=l&&(l=u,n.set(0,1,0)),d<=l&&n.set(0,0,1),o.crossVectors(s[0],n).normalize(),r[0].crossVectors(s[0],o),a[0].crossVectors(s[0],r[0]);for(let f=1;f<=t;f++){if(r[f]=r[f-1].clone(),a[f]=a[f-1].clone(),o.crossVectors(s[f-1],s[f]),o.length()>Number.EPSILON){o.normalize();let g=Math.acos(Qt(s[f-1].dot(s[f]),-1,1));r[f].applyMatrix4(c.makeRotationAxis(o,g))}a[f].crossVectors(s[f],r[f])}if(e===!0){let f=Math.acos(Qt(r[0].dot(r[t]),-1,1));f/=t,s[0].dot(o.crossVectors(r[0],r[t]))>0&&(f=-f);for(let g=1;g<=t;g++)r[g].applyMatrix4(c.makeRotationAxis(s[g],f*g)),a[g].crossVectors(s[g],r[g])}return{tangents:s,normals:r,binormals:a}}clone(){return new this.constructor().copy(this)}copy(t){return this.arcLengthDivisions=t.arcLengthDivisions,this}toJSON(){let t={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return t.arcLengthDivisions=this.arcLengthDivisions,t.type=this.type,t}fromJSON(t){return this.arcLengthDivisions=t.arcLengthDivisions,this}};function ac(){let i=0,t=0,e=0,n=0;function s(r,a,o,c){i=r,t=o,e=-3*r+3*a-2*o-c,n=2*r-2*a+o+c}return{initCatmullRom:function(r,a,o,c,l){s(a,o,l*(o-r),l*(c-a))},initNonuniformCatmullRom:function(r,a,o,c,l,h,u){let d=(a-r)/l-(o-r)/(l+h)+(o-a)/h,f=(o-a)/h-(c-a)/(h+u)+(c-o)/u;d*=h,f*=h,s(a,o,d,f)},calc:function(r){let a=r*r,o=a*r;return i+t*r+e*a+n*o}}}var ga=new G,Ul=new ac,Fl=new ac,zl=new ac,_i=class extends Pa{constructor(t=[],e=!1,n="centripetal",s=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=t,this.closed=e,this.curveType=n,this.tension=s}getPoint(t,e=new G){let n=e,s=this.points,r=s.length,a=(r-(this.closed?0:1))*t,o=Math.floor(a),c=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/r)+1)*r:c===0&&o===r-1&&(o=r-2,c=1);let l,h;this.closed||o>0?l=s[(o-1)%r]:(ga.subVectors(s[0],s[1]).add(s[0]),l=ga);let u=s[o%r],d=s[(o+1)%r];if(this.closed||o+2<r?h=s[(o+2)%r]:(ga.subVectors(s[r-1],s[r-2]).add(s[r-1]),h=ga),this.curveType==="centripetal"||this.curveType==="chordal"){let f=this.curveType==="chordal"?.5:.25,g=Math.pow(l.distanceToSquared(u),f),x=Math.pow(u.distanceToSquared(d),f),m=Math.pow(d.distanceToSquared(h),f);x<1e-4&&(x=1),g<1e-4&&(g=x),m<1e-4&&(m=x),Ul.initNonuniformCatmullRom(l.x,u.x,d.x,h.x,g,x,m),Fl.initNonuniformCatmullRom(l.y,u.y,d.y,h.y,g,x,m),zl.initNonuniformCatmullRom(l.z,u.z,d.z,h.z,g,x,m)}else this.curveType==="catmullrom"&&(Ul.initCatmullRom(l.x,u.x,d.x,h.x,this.tension),Fl.initCatmullRom(l.y,u.y,d.y,h.y,this.tension),zl.initCatmullRom(l.z,u.z,d.z,h.z,this.tension));return n.set(Ul.calc(c),Fl.calc(c),zl.calc(c)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(s.clone())}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let s=this.points[e];t.points.push(s.toArray())}return t.closed=this.closed,t.curveType=this.curveType,t.tension=this.tension,t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(new G().fromArray(s))}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}};var Tr=class i extends Ra{constructor(t=1,e=0){let n=(1+Math.sqrt(5))/2,s=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new i(t.radius,t.detail)}};var Fi=class i extends ue{constructor(t=1,e=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:n,heightSegments:s};let r=t/2,a=e/2,o=Math.floor(n),c=Math.floor(s),l=o+1,h=c+1,u=t/o,d=e/c,f=[],g=[],x=[],m=[];for(let p=0;p<h;p++){let w=p*d-a;for(let _=0;_<l;_++){let v=_*u-r;g.push(v,-w,0),x.push(0,0,1),m.push(_/o),m.push(1-p/c)}}for(let p=0;p<c;p++)for(let w=0;w<o;w++){let _=w+l*p,v=w+l*(p+1),y=w+1+l*(p+1),E=w+1+l*p;f.push(_,v,E),f.push(v,y,E)}this.setIndex(f),this.setAttribute("position",new Ht(g,3)),this.setAttribute("normal",new Ht(x,3)),this.setAttribute("uv",new Ht(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.widthSegments,t.heightSegments)}};var Ia=class extends as{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=kh,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},Na=class extends as{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};function va(i,t){return!i||i.constructor===t?i:typeof t.BYTES_PER_ELEMENT=="number"?new t(i):Array.prototype.slice.call(i)}function mf(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}var ls=class{constructor(t,e,n,s){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new e.constructor(n),this.sampleValues=e,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,n=this._cachedIndex,s=e[n],r=e[n-1];n:{t:{let a;e:{i:if(!(t<s)){for(let o=n+2;;){if(s===void 0){if(t<r)break i;return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===o)break;if(r=s,s=e[++n],t<s)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(n=2,r=o);for(let c=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===c)break;if(s=r,r=e[--n-1],t>=r)break t}a=n,n=0;break e}break n}for(;n<a;){let o=n+a>>>1;t<e[o]?a=o:n=o+1}if(s=e[n],r=e[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,s)}return this.interpolate_(n,r,t,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=t*s;for(let a=0;a!==s;++a)e[a]=n[r+a];return e}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},La=class extends ls{constructor(t,e,n,s){super(t,e,n,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Ol,endingEnd:Ol}}intervalChanged_(t,e,n){let s=this.parameterPositions,r=t-2,a=t+1,o=s[r],c=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case Bl:r=t,o=2*e-n;break;case kl:r=s.length-2,o=e+s[r]-s[r+1];break;default:r=t,o=n}if(c===void 0)switch(this.getSettings_().endingEnd){case Bl:a=t,c=2*n-e;break;case kl:a=1,c=n+s[1]-s[0];break;default:a=t-1,c=e}let l=(n-e)*.5,h=this.valueSize;this._weightPrev=l/(e-o),this._weightNext=l/(c-n),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,c=t*o,l=c-o,h=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,g=(n-e)/(s-e),x=g*g,m=x*g,p=-d*m+2*d*x-d*g,w=(1+d)*m+(-1.5-2*d)*x+(-.5+d)*g+1,_=(-1-f)*m+(1.5+f)*x+.5*g,v=f*m-f*x;for(let y=0;y!==o;++y)r[y]=p*a[h+y]+w*a[l+y]+_*a[c+y]+v*a[u+y];return r}},Da=class extends ls{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,c=t*o,l=c-o,h=(n-e)/(s-e),u=1-h;for(let d=0;d!==o;++d)r[d]=a[l+d]*u+a[c+d]*h;return r}},Ua=class extends ls{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t){return this.copySampleValue_(t-1)}},fn=class{constructor(t,e,n,s){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=va(e,this.TimeBufferType),this.values=va(n,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,n;if(e.toJSON!==this.toJSON)n=e.toJSON(t);else{n={name:t.name,times:va(t.times,Array),values:va(t.values,Array)};let s=t.getInterpolation();s!==t.DefaultInterpolation&&(n.interpolation=s)}return n.type=t.ValueTypeName,n}InterpolantFactoryMethodDiscrete(t){return new Ua(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new Da(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new La(this.times,this.values,this.getValueSize(),t)}setInterpolation(t){let e;switch(t){case gr:e=this.InterpolantFactoryMethodDiscrete;break;case Sa:e=this.InterpolantFactoryMethodLinear;break;case xa:e=this.InterpolantFactoryMethodSmooth;break}if(e===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return console.warn("THREE.KeyframeTrack:",n),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return gr;case this.InterpolantFactoryMethodLinear:return Sa;case this.InterpolantFactoryMethodSmooth:return xa}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]+=t}return this}scale(t){if(t!==1){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]*=t}return this}trim(t,e){let n=this.times,s=n.length,r=0,a=s-1;for(;r!==s&&n[r]<t;)++r;for(;a!==-1&&n[a]>e;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=n.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),t=!1);let n=this.times,s=this.values,r=n.length;r===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let c=n[o];if(typeof c=="number"&&isNaN(c)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,o,c),t=!1;break}if(a!==null&&a>c){console.error("THREE.KeyframeTrack: Out of order keys.",this,o,c,a),t=!1;break}a=c}if(s!==void 0&&mf(s))for(let o=0,c=s.length;o!==c;++o){let l=s[o];if(isNaN(l)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,o,l),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),n=this.getValueSize(),s=this.getInterpolation()===xa,r=t.length-1,a=1;for(let o=1;o<r;++o){let c=!1,l=t[o],h=t[o+1];if(l!==h&&(o!==1||l!==t[0]))if(s)c=!0;else{let u=o*n,d=u-n,f=u+n;for(let g=0;g!==n;++g){let x=e[u+g];if(x!==e[d+g]||x!==e[f+g]){c=!0;break}}}if(c){if(o!==a){t[a]=t[o];let u=o*n,d=a*n;for(let f=0;f!==n;++f)e[d+f]=e[u+f]}++a}}if(r>0){t[a]=t[r];for(let o=r*n,c=a*n,l=0;l!==n;++l)e[c+l]=e[o+l];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*n)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),n=this.constructor,s=new n(this.name,t,e);return s.createInterpolant=this.createInterpolant,s}};fn.prototype.ValueTypeName="";fn.prototype.TimeBufferType=Float32Array;fn.prototype.ValueBufferType=Float32Array;fn.prototype.DefaultInterpolation=Sa;var zi=class extends fn{constructor(t,e,n){super(t,e,n)}};zi.prototype.ValueTypeName="bool";zi.prototype.ValueBufferType=Array;zi.prototype.DefaultInterpolation=gr;zi.prototype.InterpolantFactoryMethodLinear=void 0;zi.prototype.InterpolantFactoryMethodSmooth=void 0;var Fa=class extends fn{constructor(t,e,n,s){super(t,e,n,s)}};Fa.prototype.ValueTypeName="color";var za=class extends fn{constructor(t,e,n,s){super(t,e,n,s)}};za.prototype.ValueTypeName="number";var Oa=class extends ls{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,c=(n-e)/(s-e),l=t*o;for(let h=l+o;l!==h;l+=4)Oe.slerpFlat(r,0,a,l-o,a,l,c);return r}},Er=class extends fn{constructor(t,e,n,s){super(t,e,n,s)}InterpolantFactoryMethodLinear(t){return new Oa(this.times,this.values,this.getValueSize(),t)}};Er.prototype.ValueTypeName="quaternion";Er.prototype.InterpolantFactoryMethodSmooth=void 0;var Oi=class extends fn{constructor(t,e,n){super(t,e,n)}};Oi.prototype.ValueTypeName="string";Oi.prototype.ValueBufferType=Array;Oi.prototype.DefaultInterpolation=gr;Oi.prototype.InterpolantFactoryMethodLinear=void 0;Oi.prototype.InterpolantFactoryMethodSmooth=void 0;var Ba=class extends fn{constructor(t,e,n,s){super(t,e,n,s)}};Ba.prototype.ValueTypeName="vector";var ka=class{constructor(t,e,n){let s=this,r=!1,a=0,o=0,c,l=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=n,this.abortController=new AbortController,this.itemStart=function(h){o++,r===!1&&s.onStart!==void 0&&s.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,s.onProgress!==void 0&&s.onProgress(h,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return c?c(h):h},this.setURLModifier=function(h){return c=h,this},this.addHandler=function(h,u){return l.push(h,u),this},this.removeHandler=function(h){let u=l.indexOf(h);return u!==-1&&l.splice(u,2),this},this.getHandler=function(h){for(let u=0,d=l.length;u<d;u+=2){let f=l[u],g=l[u+1];if(f.global&&(f.lastIndex=0),f.test(h))return g}return null},this.abort=function(){return this.abortController.abort(),this.abortController=new AbortController,this}}},eu=new ka,Va=class{constructor(t){this.manager=t!==void 0?t:eu,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(t,e){let n=this;return new Promise(function(s,r){n.load(t,s,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}abort(){return this}};Va.DEFAULT_MATERIAL_NAME="__DEFAULT";var Bi=class extends os{constructor(t=-1,e=1,n=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=n,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,n,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=n-t,a=n+t,o=s+e,c=s-e;if(this.view!==null&&this.view.enabled){let l=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=l*this.view.offsetX,a=r+l*this.view.width,o-=h*this.view.offsetY,c=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,c,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}};var ki=class extends ue{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}};var Ha=class extends ke{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t}};var oc="\\[\\]\\.:\\/",gf=new RegExp("["+oc+"]","g"),lc="[^"+oc+"]",vf="[^"+oc.replace("\\.","")+"]",xf=/((?:WC+[\/:])*)/.source.replace("WC",lc),_f=/(WCOD+)?/.source.replace("WCOD",vf),yf=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",lc),Mf=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",lc),Sf=new RegExp("^"+xf+_f+yf+Mf+"$"),bf=["material","materials","bones","map"],Gl=class{constructor(t,e,n){let s=n||xe.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,s)}getValue(t,e){this.bind();let n=this._targetGroup.nCachedObjects_,s=this._bindings[n];s!==void 0&&s.getValue(t,e)}setValue(t,e){let n=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=n.length;s!==r;++s)n[s].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].unbind()}},xe=class i{constructor(t,e,n){this.path=e,this.parsedPath=n||i.parseTrackName(e),this.node=i.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,n){return t&&t.isAnimationObjectGroup?new i.Composite(t,e,n):new i(t,e,n)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(gf,"")}static parseTrackName(t){let e=Sf.exec(t);if(e===null)throw new Error("PropertyBinding: Cannot parse trackName: "+t);let n={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},s=n.nodeName&&n.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=n.nodeName.substring(s+1);bf.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,s),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+t);return n}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let n=t.skeleton.getBoneByName(e);if(n!==void 0)return n}if(t.children){let n=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let c=n(o.children);if(c)return c}return null},s=n(t.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)t[e++]=n[s]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,n=e.objectName,s=e.propertyName,r=e.propertyIndex;if(t||(t=i.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let l=e.objectIndex;switch(n){case"materials":if(!t.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===l){l=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[n]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[n]}if(l!==void 0){if(t[l]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[l]}}let a=t[s];if(a===void 0){let l=e.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+l+"."+s+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!t.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}c=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(c=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};xe.Composite=Gl;xe.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};xe.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};xe.prototype.GetterByBindingType=[xe.prototype._getValue_direct,xe.prototype._getValue_array,xe.prototype._getValue_arrayElement,xe.prototype._getValue_toArray];xe.prototype.SetterByBindingTypeAndVersioning=[[xe.prototype._setValue_direct,xe.prototype._setValue_direct_setNeedsUpdate,xe.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[xe.prototype._setValue_array,xe.prototype._setValue_array_setNeedsUpdate,xe.prototype._setValue_array_setMatrixWorldNeedsUpdate],[xe.prototype._setValue_arrayElement,xe.prototype._setValue_arrayElement_setNeedsUpdate,xe.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[xe.prototype._setValue_fromArray,xe.prototype._setValue_fromArray_setNeedsUpdate,xe.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var nx=new Float32Array(1);function cc(i,t,e,n){let s=wf(n);switch(e){case ec:return i*t;case Ys:return i*t/s.components*s.byteLength;case no:return i*t/s.components*s.byteLength;case ic:return i*t*2/s.components*s.byteLength;case io:return i*t*2/s.components*s.byteLength;case nc:return i*t*3/s.components*s.byteLength;case Be:return i*t*4/s.components*s.byteLength;case so:return i*t*4/s.components*s.byteLength;case Pr:case Ir:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case Nr:case Lr:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case ao:case lo:return Math.max(i,16)*Math.max(t,8)/4;case ro:case oo:return Math.max(i,8)*Math.max(t,8)/2;case co:case ho:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case uo:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case fo:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case po:return Math.floor((i+4)/5)*Math.floor((t+3)/4)*16;case mo:return Math.floor((i+4)/5)*Math.floor((t+4)/5)*16;case go:return Math.floor((i+5)/6)*Math.floor((t+4)/5)*16;case vo:return Math.floor((i+5)/6)*Math.floor((t+5)/6)*16;case xo:return Math.floor((i+7)/8)*Math.floor((t+4)/5)*16;case _o:return Math.floor((i+7)/8)*Math.floor((t+5)/6)*16;case yo:return Math.floor((i+7)/8)*Math.floor((t+7)/8)*16;case Mo:return Math.floor((i+9)/10)*Math.floor((t+4)/5)*16;case So:return Math.floor((i+9)/10)*Math.floor((t+5)/6)*16;case bo:return Math.floor((i+9)/10)*Math.floor((t+7)/8)*16;case wo:return Math.floor((i+9)/10)*Math.floor((t+9)/10)*16;case To:return Math.floor((i+11)/12)*Math.floor((t+9)/10)*16;case Eo:return Math.floor((i+11)/12)*Math.floor((t+11)/12)*16;case Ao:case Co:case Ro:return Math.ceil(i/4)*Math.ceil(t/4)*16;case Po:case Io:return Math.ceil(i/4)*Math.ceil(t/4)*8;case No:case Lo:return Math.ceil(i/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function wf(i){switch(i){case En:case Jl:return{byteLength:1,components:1};case Ws:case Ql:case Hi:return{byteLength:2,components:1};case to:case eo:return{byteLength:2,components:4};case pn:case ja:case tn:return{byteLength:4,components:1};case jl:case tc:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"180"}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="180");/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function Tu(){let i=null,t=!1,e=null,n=null;function s(r,a){e(r,a),n=i.requestAnimationFrame(s)}return{start:function(){t!==!0&&e!==null&&(n=i.requestAnimationFrame(s),t=!0)},stop:function(){i.cancelAnimationFrame(n),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){i=r}}}function Ef(i){let t=new WeakMap;function e(o,c){let l=o.array,h=o.usage,u=l.byteLength,d=i.createBuffer();i.bindBuffer(c,d),i.bufferData(c,l,h),o.onUploadCallback();let f;if(l instanceof Float32Array)f=i.FLOAT;else if(typeof Float16Array<"u"&&l instanceof Float16Array)f=i.HALF_FLOAT;else if(l instanceof Uint16Array)o.isFloat16BufferAttribute?f=i.HALF_FLOAT:f=i.UNSIGNED_SHORT;else if(l instanceof Int16Array)f=i.SHORT;else if(l instanceof Uint32Array)f=i.UNSIGNED_INT;else if(l instanceof Int32Array)f=i.INT;else if(l instanceof Int8Array)f=i.BYTE;else if(l instanceof Uint8Array)f=i.UNSIGNED_BYTE;else if(l instanceof Uint8ClampedArray)f=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+l);return{buffer:d,type:f,bytesPerElement:l.BYTES_PER_ELEMENT,version:o.version,size:u}}function n(o,c,l){let h=c.array,u=c.updateRanges;if(i.bindBuffer(l,o),u.length===0)i.bufferSubData(l,0,h);else{u.sort((f,g)=>f.start-g.start);let d=0;for(let f=1;f<u.length;f++){let g=u[d],x=u[f];x.start<=g.start+g.count+1?g.count=Math.max(g.count,x.start+x.count-g.start):(++d,u[d]=x)}u.length=d+1;for(let f=0,g=u.length;f<g;f++){let x=u[f];i.bufferSubData(l,x.start*h.BYTES_PER_ELEMENT,h,x.start,x.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(o){return o.isInterleavedBufferAttribute&&(o=o.data),t.get(o)}function r(o){o.isInterleavedBufferAttribute&&(o=o.data);let c=t.get(o);c&&(i.deleteBuffer(c.buffer),t.delete(o))}function a(o,c){if(o.isInterleavedBufferAttribute&&(o=o.data),o.isGLBufferAttribute){let h=t.get(o);(!h||h.version<o.version)&&t.set(o,{buffer:o.buffer,type:o.type,bytesPerElement:o.elementSize,version:o.version});return}let l=t.get(o);if(l===void 0)t.set(o,e(o,c));else if(l.version<o.version){if(l.size!==o.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(l.buffer,o,c),l.version=o.version}}return{get:s,remove:r,update:a}}var Af=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Cf=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Rf=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Pf=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,If=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Nf=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Lf=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Df=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Uf=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,Ff=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,zf=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Of=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Bf=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,kf=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Vf=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,Hf=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Gf=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Wf=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,Xf=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,qf=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,Yf=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,Zf=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,$f=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,Kf=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,Jf=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,Qf=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,jf=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,tp=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,ep=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,np=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,ip="gl_FragColor = linearToOutputTexel( gl_FragColor );",sp=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,rp=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,ap=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,op=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,lp=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,cp=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,hp=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,up=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,dp=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fp=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,pp=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,mp=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,gp=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,vp=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,xp=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,_p=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,yp=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Mp=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Sp=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,bp=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,wp=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Tp=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,Ep=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,Ap=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Cp=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Rp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Pp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Ip=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Np=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Lp=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Dp=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Up=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Fp=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,zp=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Op=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Bp=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,kp=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Vp=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Hp=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Gp=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Wp=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,Xp=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,qp=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Yp=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Zp=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,$p=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,Kp=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Jp=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,Qp=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,jp=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,tm=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,em=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,nm=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,im=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,sm=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,rm=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,am=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,om=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,lm=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow( sampler2D shadow, vec2 uv, float compare ) {
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare, distribution.x );
		#endif
		if ( hard_shadow != 1.0 ) {
			float distance = compare - distribution.x;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,cm=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,hm=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,um=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,dm=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,fm=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,pm=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,mm=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,gm=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,vm=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,xm=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,_m=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,ym=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Mm=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,Sm=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,bm=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,wm=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Tm=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Em=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Am=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Cm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Rm=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Pm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Im=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Nm=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Lm=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Dm=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Um=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,Fm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,zm=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Om=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Bm=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,km=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Vm=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Hm=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Gm=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Wm=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Xm=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,qm=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,Ym=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Zm=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,$m=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Km=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,Jm=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Qm=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,jm=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,t0=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,e0=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,n0=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,i0=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,s0=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,r0=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Zt={alphahash_fragment:Af,alphahash_pars_fragment:Cf,alphamap_fragment:Rf,alphamap_pars_fragment:Pf,alphatest_fragment:If,alphatest_pars_fragment:Nf,aomap_fragment:Lf,aomap_pars_fragment:Df,batching_pars_vertex:Uf,batching_vertex:Ff,begin_vertex:zf,beginnormal_vertex:Of,bsdfs:Bf,iridescence_fragment:kf,bumpmap_pars_fragment:Vf,clipping_planes_fragment:Hf,clipping_planes_pars_fragment:Gf,clipping_planes_pars_vertex:Wf,clipping_planes_vertex:Xf,color_fragment:qf,color_pars_fragment:Yf,color_pars_vertex:Zf,color_vertex:$f,common:Kf,cube_uv_reflection_fragment:Jf,defaultnormal_vertex:Qf,displacementmap_pars_vertex:jf,displacementmap_vertex:tp,emissivemap_fragment:ep,emissivemap_pars_fragment:np,colorspace_fragment:ip,colorspace_pars_fragment:sp,envmap_fragment:rp,envmap_common_pars_fragment:ap,envmap_pars_fragment:op,envmap_pars_vertex:lp,envmap_physical_pars_fragment:_p,envmap_vertex:cp,fog_vertex:hp,fog_pars_vertex:up,fog_fragment:dp,fog_pars_fragment:fp,gradientmap_pars_fragment:pp,lightmap_pars_fragment:mp,lights_lambert_fragment:gp,lights_lambert_pars_fragment:vp,lights_pars_begin:xp,lights_toon_fragment:yp,lights_toon_pars_fragment:Mp,lights_phong_fragment:Sp,lights_phong_pars_fragment:bp,lights_physical_fragment:wp,lights_physical_pars_fragment:Tp,lights_fragment_begin:Ep,lights_fragment_maps:Ap,lights_fragment_end:Cp,logdepthbuf_fragment:Rp,logdepthbuf_pars_fragment:Pp,logdepthbuf_pars_vertex:Ip,logdepthbuf_vertex:Np,map_fragment:Lp,map_pars_fragment:Dp,map_particle_fragment:Up,map_particle_pars_fragment:Fp,metalnessmap_fragment:zp,metalnessmap_pars_fragment:Op,morphinstance_vertex:Bp,morphcolor_vertex:kp,morphnormal_vertex:Vp,morphtarget_pars_vertex:Hp,morphtarget_vertex:Gp,normal_fragment_begin:Wp,normal_fragment_maps:Xp,normal_pars_fragment:qp,normal_pars_vertex:Yp,normal_vertex:Zp,normalmap_pars_fragment:$p,clearcoat_normal_fragment_begin:Kp,clearcoat_normal_fragment_maps:Jp,clearcoat_pars_fragment:Qp,iridescence_pars_fragment:jp,opaque_fragment:tm,packing:em,premultiplied_alpha_fragment:nm,project_vertex:im,dithering_fragment:sm,dithering_pars_fragment:rm,roughnessmap_fragment:am,roughnessmap_pars_fragment:om,shadowmap_pars_fragment:lm,shadowmap_pars_vertex:cm,shadowmap_vertex:hm,shadowmask_pars_fragment:um,skinbase_vertex:dm,skinning_pars_vertex:fm,skinning_vertex:pm,skinnormal_vertex:mm,specularmap_fragment:gm,specularmap_pars_fragment:vm,tonemapping_fragment:xm,tonemapping_pars_fragment:_m,transmission_fragment:ym,transmission_pars_fragment:Mm,uv_pars_fragment:Sm,uv_pars_vertex:bm,uv_vertex:wm,worldpos_vertex:Tm,background_vert:Em,background_frag:Am,backgroundCube_vert:Cm,backgroundCube_frag:Rm,cube_vert:Pm,cube_frag:Im,depth_vert:Nm,depth_frag:Lm,distanceRGBA_vert:Dm,distanceRGBA_frag:Um,equirect_vert:Fm,equirect_frag:zm,linedashed_vert:Om,linedashed_frag:Bm,meshbasic_vert:km,meshbasic_frag:Vm,meshlambert_vert:Hm,meshlambert_frag:Gm,meshmatcap_vert:Wm,meshmatcap_frag:Xm,meshnormal_vert:qm,meshnormal_frag:Ym,meshphong_vert:Zm,meshphong_frag:$m,meshphysical_vert:Km,meshphysical_frag:Jm,meshtoon_vert:Qm,meshtoon_frag:jm,points_vert:t0,points_frag:e0,shadow_vert:n0,shadow_frag:i0,sprite_vert:s0,sprite_frag:r0},mt={common:{diffuse:{value:new ee(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Xt},alphaMap:{value:null},alphaMapTransform:{value:new Xt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Xt}},envmap:{envMap:{value:null},envMapRotation:{value:new Xt},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Xt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Xt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Xt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Xt},normalScale:{value:new Yt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Xt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Xt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Xt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Xt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new ee(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new ee(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Xt},alphaTest:{value:0},uvTransform:{value:new Xt}},sprite:{diffuse:{value:new ee(16777215)},opacity:{value:1},center:{value:new Yt(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Xt},alphaMap:{value:null},alphaMapTransform:{value:new Xt},alphaTest:{value:0}}},Jn={basic:{uniforms:Ke([mt.common,mt.specularmap,mt.envmap,mt.aomap,mt.lightmap,mt.fog]),vertexShader:Zt.meshbasic_vert,fragmentShader:Zt.meshbasic_frag},lambert:{uniforms:Ke([mt.common,mt.specularmap,mt.envmap,mt.aomap,mt.lightmap,mt.emissivemap,mt.bumpmap,mt.normalmap,mt.displacementmap,mt.fog,mt.lights,{emissive:{value:new ee(0)}}]),vertexShader:Zt.meshlambert_vert,fragmentShader:Zt.meshlambert_frag},phong:{uniforms:Ke([mt.common,mt.specularmap,mt.envmap,mt.aomap,mt.lightmap,mt.emissivemap,mt.bumpmap,mt.normalmap,mt.displacementmap,mt.fog,mt.lights,{emissive:{value:new ee(0)},specular:{value:new ee(1118481)},shininess:{value:30}}]),vertexShader:Zt.meshphong_vert,fragmentShader:Zt.meshphong_frag},standard:{uniforms:Ke([mt.common,mt.envmap,mt.aomap,mt.lightmap,mt.emissivemap,mt.bumpmap,mt.normalmap,mt.displacementmap,mt.roughnessmap,mt.metalnessmap,mt.fog,mt.lights,{emissive:{value:new ee(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Zt.meshphysical_vert,fragmentShader:Zt.meshphysical_frag},toon:{uniforms:Ke([mt.common,mt.aomap,mt.lightmap,mt.emissivemap,mt.bumpmap,mt.normalmap,mt.displacementmap,mt.gradientmap,mt.fog,mt.lights,{emissive:{value:new ee(0)}}]),vertexShader:Zt.meshtoon_vert,fragmentShader:Zt.meshtoon_frag},matcap:{uniforms:Ke([mt.common,mt.bumpmap,mt.normalmap,mt.displacementmap,mt.fog,{matcap:{value:null}}]),vertexShader:Zt.meshmatcap_vert,fragmentShader:Zt.meshmatcap_frag},points:{uniforms:Ke([mt.points,mt.fog]),vertexShader:Zt.points_vert,fragmentShader:Zt.points_frag},dashed:{uniforms:Ke([mt.common,mt.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Zt.linedashed_vert,fragmentShader:Zt.linedashed_frag},depth:{uniforms:Ke([mt.common,mt.displacementmap]),vertexShader:Zt.depth_vert,fragmentShader:Zt.depth_frag},normal:{uniforms:Ke([mt.common,mt.bumpmap,mt.normalmap,mt.displacementmap,{opacity:{value:1}}]),vertexShader:Zt.meshnormal_vert,fragmentShader:Zt.meshnormal_frag},sprite:{uniforms:Ke([mt.sprite,mt.fog]),vertexShader:Zt.sprite_vert,fragmentShader:Zt.sprite_frag},background:{uniforms:{uvTransform:{value:new Xt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Zt.background_vert,fragmentShader:Zt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Xt}},vertexShader:Zt.backgroundCube_vert,fragmentShader:Zt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Zt.cube_vert,fragmentShader:Zt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Zt.equirect_vert,fragmentShader:Zt.equirect_frag},distanceRGBA:{uniforms:Ke([mt.common,mt.displacementmap,{referencePosition:{value:new G},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Zt.distanceRGBA_vert,fragmentShader:Zt.distanceRGBA_frag},shadow:{uniforms:Ke([mt.lights,mt.fog,{color:{value:new ee(0)},opacity:{value:1}}]),vertexShader:Zt.shadow_vert,fragmentShader:Zt.shadow_frag}};Jn.physical={uniforms:Ke([Jn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Xt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Xt},clearcoatNormalScale:{value:new Yt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Xt},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Xt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Xt},sheen:{value:0},sheenColor:{value:new ee(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Xt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Xt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Xt},transmissionSamplerSize:{value:new Yt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Xt},attenuationDistance:{value:0},attenuationColor:{value:new ee(0)},specularColor:{value:new ee(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Xt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Xt},anisotropyVector:{value:new Yt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Xt}}]),vertexShader:Zt.meshphysical_vert,fragmentShader:Zt.meshphysical_frag};var Do={r:0,b:0,g:0},fs=new dn,a0=new Wt;function o0(i,t,e,n,s,r,a){let o=new ee(0),c=r===!0?0:1,l,h,u=null,d=0,f=null;function g(_){let v=_.isScene===!0?_.background:null;return v&&v.isTexture&&(v=(_.backgroundBlurriness>0?e:t).get(v)),v}function x(_){let v=!1,y=g(_);y===null?p(o,c):y&&y.isColor&&(p(y,1),v=!0);let E=i.xr.getEnvironmentBlendMode();E==="additive"?n.buffers.color.setClear(0,0,0,1,a):E==="alpha-blend"&&n.buffers.color.setClear(0,0,0,0,a),(i.autoClear||v)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function m(_,v){let y=g(v);y&&(y.isCubeTexture||y.mapping===Cr)?(h===void 0&&(h=new le(new Ui(1,1,1),new Re({name:"BackgroundCubeMaterial",uniforms:ds(Jn.backgroundCube.uniforms),vertexShader:Jn.backgroundCube.vertexShader,fragmentShader:Jn.backgroundCube.fragmentShader,side:He,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),h.geometry.deleteAttribute("normal"),h.geometry.deleteAttribute("uv"),h.onBeforeRender=function(E,A,P){this.matrixWorld.copyPosition(P.matrixWorld)},Object.defineProperty(h.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),s.update(h)),fs.copy(v.backgroundRotation),fs.x*=-1,fs.y*=-1,fs.z*=-1,y.isCubeTexture&&y.isRenderTargetTexture===!1&&(fs.y*=-1,fs.z*=-1),h.material.uniforms.envMap.value=y,h.material.uniforms.flipEnvMap.value=y.isCubeTexture&&y.isRenderTargetTexture===!1?-1:1,h.material.uniforms.backgroundBlurriness.value=v.backgroundBlurriness,h.material.uniforms.backgroundIntensity.value=v.backgroundIntensity,h.material.uniforms.backgroundRotation.value.setFromMatrix4(a0.makeRotationFromEuler(fs)),h.material.toneMapped=ie.getTransfer(y.colorSpace)!==oe,(u!==y||d!==y.version||f!==i.toneMapping)&&(h.material.needsUpdate=!0,u=y,d=y.version,f=i.toneMapping),h.layers.enableAll(),_.unshift(h,h.geometry,h.material,0,0,null)):y&&y.isTexture&&(l===void 0&&(l=new le(new Fi(2,2),new Re({name:"BackgroundMaterial",uniforms:ds(Jn.background.uniforms),vertexShader:Jn.background.vertexShader,fragmentShader:Jn.background.fragmentShader,side:Bn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),s.update(l)),l.material.uniforms.t2D.value=y,l.material.uniforms.backgroundIntensity.value=v.backgroundIntensity,l.material.toneMapped=ie.getTransfer(y.colorSpace)!==oe,y.matrixAutoUpdate===!0&&y.updateMatrix(),l.material.uniforms.uvTransform.value.copy(y.matrix),(u!==y||d!==y.version||f!==i.toneMapping)&&(l.material.needsUpdate=!0,u=y,d=y.version,f=i.toneMapping),l.layers.enableAll(),_.unshift(l,l.geometry,l.material,0,0,null))}function p(_,v){_.getRGB(Do,rc(i)),n.buffers.color.setClear(Do.r,Do.g,Do.b,v,a)}function w(){h!==void 0&&(h.geometry.dispose(),h.material.dispose(),h=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return o},setClearColor:function(_,v=1){o.set(_),c=v,p(o,c)},getClearAlpha:function(){return c},setClearAlpha:function(_){c=_,p(o,c)},render:x,addToRenderList:m,dispose:w}}function l0(i,t){let e=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=d(null),r=s,a=!1;function o(b,R,L,D,I){let N=!1,O=u(D,L,R);r!==O&&(r=O,l(r.object)),N=f(b,D,L,I),N&&g(b,D,L,I),I!==null&&t.update(I,i.ELEMENT_ARRAY_BUFFER),(N||a)&&(a=!1,v(b,R,L,D),I!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,t.get(I).buffer))}function c(){return i.createVertexArray()}function l(b){return i.bindVertexArray(b)}function h(b){return i.deleteVertexArray(b)}function u(b,R,L){let D=L.wireframe===!0,I=n[b.id];I===void 0&&(I={},n[b.id]=I);let N=I[R.id];N===void 0&&(N={},I[R.id]=N);let O=N[D];return O===void 0&&(O=d(c()),N[D]=O),O}function d(b){let R=[],L=[],D=[];for(let I=0;I<e;I++)R[I]=0,L[I]=0,D[I]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:R,enabledAttributes:L,attributeDivisors:D,object:b,attributes:{},index:null}}function f(b,R,L,D){let I=r.attributes,N=R.attributes,O=0,X=L.getAttributes();for(let B in X)if(X[B].location>=0){let j=I[B],st=N[B];if(st===void 0&&(B==="instanceMatrix"&&b.instanceMatrix&&(st=b.instanceMatrix),B==="instanceColor"&&b.instanceColor&&(st=b.instanceColor)),j===void 0||j.attribute!==st||st&&j.data!==st.data)return!0;O++}return r.attributesNum!==O||r.index!==D}function g(b,R,L,D){let I={},N=R.attributes,O=0,X=L.getAttributes();for(let B in X)if(X[B].location>=0){let j=N[B];j===void 0&&(B==="instanceMatrix"&&b.instanceMatrix&&(j=b.instanceMatrix),B==="instanceColor"&&b.instanceColor&&(j=b.instanceColor));let st={};st.attribute=j,j&&j.data&&(st.data=j.data),I[B]=st,O++}r.attributes=I,r.attributesNum=O,r.index=D}function x(){let b=r.newAttributes;for(let R=0,L=b.length;R<L;R++)b[R]=0}function m(b){p(b,0)}function p(b,R){let L=r.newAttributes,D=r.enabledAttributes,I=r.attributeDivisors;L[b]=1,D[b]===0&&(i.enableVertexAttribArray(b),D[b]=1),I[b]!==R&&(i.vertexAttribDivisor(b,R),I[b]=R)}function w(){let b=r.newAttributes,R=r.enabledAttributes;for(let L=0,D=R.length;L<D;L++)R[L]!==b[L]&&(i.disableVertexAttribArray(L),R[L]=0)}function _(b,R,L,D,I,N,O){O===!0?i.vertexAttribIPointer(b,R,L,I,N):i.vertexAttribPointer(b,R,L,D,I,N)}function v(b,R,L,D){x();let I=D.attributes,N=L.getAttributes(),O=R.defaultAttributeValues;for(let X in N){let B=N[X];if(B.location>=0){let Q=I[X];if(Q===void 0&&(X==="instanceMatrix"&&b.instanceMatrix&&(Q=b.instanceMatrix),X==="instanceColor"&&b.instanceColor&&(Q=b.instanceColor)),Q!==void 0){let j=Q.normalized,st=Q.itemSize,pt=t.get(Q);if(pt===void 0)continue;let Rt=pt.buffer,Pt=pt.type,kt=pt.bytesPerElement,J=Pt===i.INT||Pt===i.UNSIGNED_INT||Q.gpuType===ja;if(Q.isInterleavedBufferAttribute){let nt=Q.data,gt=nt.stride,Nt=Q.offset;if(nt.isInstancedInterleavedBuffer){for(let At=0;At<B.locationSize;At++)p(B.location+At,nt.meshPerAttribute);b.isInstancedMesh!==!0&&D._maxInstanceCount===void 0&&(D._maxInstanceCount=nt.meshPerAttribute*nt.count)}else for(let At=0;At<B.locationSize;At++)m(B.location+At);i.bindBuffer(i.ARRAY_BUFFER,Rt);for(let At=0;At<B.locationSize;At++)_(B.location+At,st/B.locationSize,Pt,j,gt*kt,(Nt+st/B.locationSize*At)*kt,J)}else{if(Q.isInstancedBufferAttribute){for(let nt=0;nt<B.locationSize;nt++)p(B.location+nt,Q.meshPerAttribute);b.isInstancedMesh!==!0&&D._maxInstanceCount===void 0&&(D._maxInstanceCount=Q.meshPerAttribute*Q.count)}else for(let nt=0;nt<B.locationSize;nt++)m(B.location+nt);i.bindBuffer(i.ARRAY_BUFFER,Rt);for(let nt=0;nt<B.locationSize;nt++)_(B.location+nt,st/B.locationSize,Pt,j,st*kt,st/B.locationSize*nt*kt,J)}}else if(O!==void 0){let j=O[X];if(j!==void 0)switch(j.length){case 2:i.vertexAttrib2fv(B.location,j);break;case 3:i.vertexAttrib3fv(B.location,j);break;case 4:i.vertexAttrib4fv(B.location,j);break;default:i.vertexAttrib1fv(B.location,j)}}}}w()}function y(){P();for(let b in n){let R=n[b];for(let L in R){let D=R[L];for(let I in D)h(D[I].object),delete D[I];delete R[L]}delete n[b]}}function E(b){if(n[b.id]===void 0)return;let R=n[b.id];for(let L in R){let D=R[L];for(let I in D)h(D[I].object),delete D[I];delete R[L]}delete n[b.id]}function A(b){for(let R in n){let L=n[R];if(L[b.id]===void 0)continue;let D=L[b.id];for(let I in D)h(D[I].object),delete D[I];delete L[b.id]}}function P(){S(),a=!0,r!==s&&(r=s,l(r.object))}function S(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:P,resetDefaultState:S,dispose:y,releaseStatesOfGeometry:E,releaseStatesOfProgram:A,initAttributes:x,enableAttribute:m,disableUnusedAttributes:w}}function c0(i,t,e){let n;function s(l){n=l}function r(l,h){i.drawArrays(n,l,h),e.update(h,n,1)}function a(l,h,u){u!==0&&(i.drawArraysInstanced(n,l,h,u),e.update(h,n,u))}function o(l,h,u){if(u===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,h,0,u);let f=0;for(let g=0;g<u;g++)f+=h[g];e.update(f,n,1)}function c(l,h,u,d){if(u===0)return;let f=t.get("WEBGL_multi_draw");if(f===null)for(let g=0;g<l.length;g++)a(l[g],h[g],d[g]);else{f.multiDrawArraysInstancedWEBGL(n,l,0,h,0,d,0,u);let g=0;for(let x=0;x<u;x++)g+=h[x]*d[x];e.update(g,n,1)}}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o,this.renderMultiDrawInstances=c}function h0(i,t,e,n){let s;function r(){if(s!==void 0)return s;if(t.has("EXT_texture_filter_anisotropic")===!0){let A=t.get("EXT_texture_filter_anisotropic");s=i.getParameter(A.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(A){return!(A!==Be&&n.convert(A)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(A){let P=A===Hi&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(A!==En&&n.convert(A)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE)&&A!==tn&&!P)}function c(A){if(A==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";A="mediump"}return A==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let l=e.precision!==void 0?e.precision:"highp",h=c(l);h!==l&&(console.warn("THREE.WebGLRenderer:",l,"not supported, using",h,"instead."),l=h);let u=e.logarithmicDepthBuffer===!0,d=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),f=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),g=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),x=i.getParameter(i.MAX_TEXTURE_SIZE),m=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),p=i.getParameter(i.MAX_VERTEX_ATTRIBS),w=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),_=i.getParameter(i.MAX_VARYING_VECTORS),v=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),y=g>0,E=i.getParameter(i.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:c,textureFormatReadable:a,textureTypeReadable:o,precision:l,logarithmicDepthBuffer:u,reversedDepthBuffer:d,maxTextures:f,maxVertexTextures:g,maxTextureSize:x,maxCubemapSize:m,maxAttributes:p,maxVertexUniforms:w,maxVaryings:_,maxFragmentUniforms:v,vertexTextures:y,maxSamples:E}}function u0(i){let t=this,e=null,n=0,s=!1,r=!1,a=new Yn,o=new Xt,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){let f=u.length!==0||d||n!==0||s;return s=d,n=u.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){e=h(u,d,0)},this.setState=function(u,d,f){let g=u.clippingPlanes,x=u.clipIntersection,m=u.clipShadows,p=i.get(u);if(!s||g===null||g.length===0||r&&!m)r?h(null):l();else{let w=r?0:n,_=w*4,v=p.clippingState||null;c.value=v,v=h(g,d,_,f);for(let y=0;y!==_;++y)v[y]=e[y];p.clippingState=v,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=w}};function l(){c.value!==e&&(c.value=e,c.needsUpdate=n>0),t.numPlanes=n,t.numIntersection=0}function h(u,d,f,g){let x=u!==null?u.length:0,m=null;if(x!==0){if(m=c.value,g!==!0||m===null){let p=f+x*4,w=d.matrixWorldInverse;o.getNormalMatrix(w),(m===null||m.length<p)&&(m=new Float32Array(p));for(let _=0,v=f;_!==x;++_,v+=4)a.copy(u[_]).applyMatrix4(w,o),a.normal.toArray(m,v),m[v+3]=a.constant}c.value=m,c.needsUpdate=!0}return t.numPlanes=x,t.numIntersection=0,m}}function d0(i){let t=new WeakMap;function e(a,o){return o===Ka?a.mapping=cs:o===Ja&&(a.mapping=hs),a}function n(a){if(a&&a.isTexture){let o=a.mapping;if(o===Ka||o===Ja)if(t.has(a)){let c=t.get(a).texture;return e(c,a.mapping)}else{let c=a.image;if(c&&c.height>0){let l=new Ca(c.height);return l.fromEquirectangularTexture(i,a),t.set(a,l),a.addEventListener("dispose",s),e(l.texture,a.mapping)}else return null}}return a}function s(a){let o=a.target;o.removeEventListener("dispose",s);let c=t.get(o);c!==void 0&&(t.delete(o),c.dispose())}function r(){t=new WeakMap}return{get:n,dispose:r}}var $s=4,nu=[.125,.215,.35,.446,.526,.582],gs=20,hc=new Bi,iu=new ee,uc=null,dc=0,fc=0,pc=!1,ms=(1+Math.sqrt(5))/2,Zs=1/ms,su=[new G(-ms,Zs,0),new G(ms,Zs,0),new G(-Zs,0,ms),new G(Zs,0,ms),new G(0,ms,-Zs),new G(0,ms,Zs),new G(-1,1,-1),new G(1,1,-1),new G(-1,1,1),new G(1,1,1)],f0=new G,zo=class{constructor(t){this._renderer=t,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(t,e=0,n=.1,s=100,r={}){let{size:a=256,position:o=f0}=r;uc=this._renderer.getRenderTarget(),dc=this._renderer.getActiveCubeFace(),fc=this._renderer.getActiveMipmapLevel(),pc=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(a);let c=this._allocateTargets();return c.depthBuffer=!0,this._sceneToCubeUV(t,n,s,c,o),e>0&&this._blur(c,0,0,e),this._applyPMREM(c),this._cleanup(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=ou(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=au(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(t){this._lodMax=Math.floor(Math.log2(t)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let t=0;t<this._lodPlanes.length;t++)this._lodPlanes[t].dispose()}_cleanup(t){this._renderer.setRenderTarget(uc,dc,fc),this._renderer.xr.enabled=pc,t.scissorTest=!1,Uo(t,0,0,t.width,t.height)}_fromTexture(t,e){t.mapping===cs||t.mapping===hs?this._setSize(t.image.length===0?16:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4),uc=this._renderer.getRenderTarget(),dc=this._renderer.getActiveCubeFace(),fc=this._renderer.getActiveMipmapLevel(),pc=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let n=e||this._allocateTargets();return this._textureToCubeUV(t,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){let t=3*Math.max(this._cubeSize,112),e=4*this._cubeSize,n={magFilter:ye,minFilter:ye,generateMipmaps:!1,type:Hi,format:Be,colorSpace:mi,depthBuffer:!1},s=ru(t,e,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==t||this._pingPongRenderTarget.height!==e){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=ru(t,e,n);let{_lodMax:r}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=p0(r)),this._blurMaterial=m0(r,t,e)}return s}_compileMaterial(t){let e=new le(this._lodPlanes[0],t);this._renderer.compile(e,hc)}_sceneToCubeUV(t,e,n,s,r){let c=new ke(90,1,e,n),l=[1,-1,1,1,1,1],h=[1,1,1,-1,-1,-1],u=this._renderer,d=u.autoClear,f=u.toneMapping;u.getClearColor(iu),u.toneMapping=kn,u.autoClear=!1,u.state.buffers.depth.getReversed()&&(u.setRenderTarget(s),u.clearDepth(),u.setRenderTarget(null));let x=new Mr({name:"PMREM.Background",side:He,depthWrite:!1,depthTest:!1}),m=new le(new Ui,x),p=!1,w=t.background;w?w.isColor&&(x.color.copy(w),t.background=null,p=!0):(x.color.copy(iu),p=!0);for(let _=0;_<6;_++){let v=_%3;v===0?(c.up.set(0,l[_],0),c.position.set(r.x,r.y,r.z),c.lookAt(r.x+h[_],r.y,r.z)):v===1?(c.up.set(0,0,l[_]),c.position.set(r.x,r.y,r.z),c.lookAt(r.x,r.y+h[_],r.z)):(c.up.set(0,l[_],0),c.position.set(r.x,r.y,r.z),c.lookAt(r.x,r.y,r.z+h[_]));let y=this._cubeSize;Uo(s,v*y,_>2?y:0,y,y),u.setRenderTarget(s),p&&u.render(m,c),u.render(t,c)}m.geometry.dispose(),m.material.dispose(),u.toneMapping=f,u.autoClear=d,t.background=w}_textureToCubeUV(t,e){let n=this._renderer,s=t.mapping===cs||t.mapping===hs;s?(this._cubemapMaterial===null&&(this._cubemapMaterial=ou()),this._cubemapMaterial.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=au());let r=s?this._cubemapMaterial:this._equirectMaterial,a=new le(this._lodPlanes[0],r),o=r.uniforms;o.envMap.value=t;let c=this._cubeSize;Uo(e,0,0,3*c,2*c),n.setRenderTarget(e),n.render(a,hc)}_applyPMREM(t){let e=this._renderer,n=e.autoClear;e.autoClear=!1;let s=this._lodPlanes.length;for(let r=1;r<s;r++){let a=Math.sqrt(this._sigmas[r]*this._sigmas[r]-this._sigmas[r-1]*this._sigmas[r-1]),o=su[(s-r-1)%su.length];this._blur(t,r-1,r,a,o)}e.autoClear=n}_blur(t,e,n,s,r){let a=this._pingPongRenderTarget;this._halfBlur(t,a,e,n,s,"latitudinal",r),this._halfBlur(a,t,n,n,s,"longitudinal",r)}_halfBlur(t,e,n,s,r,a,o){let c=this._renderer,l=this._blurMaterial;a!=="latitudinal"&&a!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let h=3,u=new le(this._lodPlanes[s],l),d=l.uniforms,f=this._sizeLods[n]-1,g=isFinite(r)?Math.PI/(2*f):2*Math.PI/(2*gs-1),x=r/g,m=isFinite(r)?1+Math.floor(h*x):gs;m>gs&&console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${m} samples when the maximum is set to ${gs}`);let p=[],w=0;for(let A=0;A<gs;++A){let P=A/x,S=Math.exp(-P*P/2);p.push(S),A===0?w+=S:A<m&&(w+=2*S)}for(let A=0;A<p.length;A++)p[A]=p[A]/w;d.envMap.value=t.texture,d.samples.value=m,d.weights.value=p,d.latitudinal.value=a==="latitudinal",o&&(d.poleAxis.value=o);let{_lodMax:_}=this;d.dTheta.value=g,d.mipInt.value=_-n;let v=this._sizeLods[s],y=3*v*(s>_-$s?s-_+$s:0),E=4*(this._cubeSize-v);Uo(e,y,E,3*v,2*v),c.setRenderTarget(e),c.render(u,hc)}};function p0(i){let t=[],e=[],n=[],s=i,r=i-$s+1+nu.length;for(let a=0;a<r;a++){let o=Math.pow(2,s);e.push(o);let c=1/o;a>i-$s?c=nu[a-i+$s-1]:a===0&&(c=0),n.push(c);let l=1/(o-2),h=-l,u=1+l,d=[h,h,u,h,u,u,h,h,u,u,h,u],f=6,g=6,x=3,m=2,p=1,w=new Float32Array(x*g*f),_=new Float32Array(m*g*f),v=new Float32Array(p*g*f);for(let E=0;E<f;E++){let A=E%3*2/3-1,P=E>2?0:-1,S=[A,P,0,A+2/3,P,0,A+2/3,P+1,0,A,P,0,A+2/3,P+1,0,A,P+1,0];w.set(S,x*g*E),_.set(d,m*g*E);let b=[E,E,E,E,E,E];v.set(b,p*g*E)}let y=new ue;y.setAttribute("position",new te(w,x)),y.setAttribute("uv",new te(_,m)),y.setAttribute("faceIndex",new te(v,p)),t.push(y),s>$s&&s--}return{lodPlanes:t,sizeLods:e,sigmas:n}}function ru(i,t,e){let n=new Ze(i,t,e);return n.texture.mapping=Cr,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function Uo(i,t,e,n,s){i.viewport.set(t,e,n,s),i.scissor.set(t,e,n,s)}function m0(i,t,e){let n=new Float32Array(gs),s=new G(0,1,0);return new Re({name:"SphericalGaussianBlur",defines:{n:gs,CUBEUV_TEXEL_WIDTH:1/t,CUBEUV_TEXEL_HEIGHT:1/e,CUBEUV_MAX_MIP:`${i}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:n},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:s}},vertexShader:wc(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:yi,depthTest:!1,depthWrite:!1})}function au(){return new Re({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:wc(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:yi,depthTest:!1,depthWrite:!1})}function ou(){return new Re({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:wc(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:yi,depthTest:!1,depthWrite:!1})}function wc(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function g0(i){let t=new WeakMap,e=null;function n(o){if(o&&o.isTexture){let c=o.mapping,l=c===Ka||c===Ja,h=c===cs||c===hs;if(l||h){let u=t.get(o),d=u!==void 0?u.texture.pmremVersion:0;if(o.isRenderTargetTexture&&o.pmremVersion!==d)return e===null&&(e=new zo(i)),u=l?e.fromEquirectangular(o,u):e.fromCubemap(o,u),u.texture.pmremVersion=o.pmremVersion,t.set(o,u),u.texture;if(u!==void 0)return u.texture;{let f=o.image;return l&&f&&f.height>0||h&&f&&s(f)?(e===null&&(e=new zo(i)),u=l?e.fromEquirectangular(o):e.fromCubemap(o),u.texture.pmremVersion=o.pmremVersion,t.set(o,u),o.addEventListener("dispose",r),u.texture):null}}}return o}function s(o){let c=0,l=6;for(let h=0;h<l;h++)o[h]!==void 0&&c++;return c===l}function r(o){let c=o.target;c.removeEventListener("dispose",r);let l=t.get(c);l!==void 0&&(t.delete(c),l.dispose())}function a(){t=new WeakMap,e!==null&&(e.dispose(),e=null)}return{get:n,dispose:a}}function v0(i){let t={};function e(n){if(t[n]!==void 0)return t[n];let s;switch(n){case"WEBGL_depth_texture":s=i.getExtension("WEBGL_depth_texture")||i.getExtension("MOZ_WEBGL_depth_texture")||i.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":s=i.getExtension("EXT_texture_filter_anisotropic")||i.getExtension("MOZ_EXT_texture_filter_anisotropic")||i.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":s=i.getExtension("WEBGL_compressed_texture_s3tc")||i.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":s=i.getExtension("WEBGL_compressed_texture_pvrtc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:s=i.getExtension(n)}return t[n]=s,s}return{has:function(n){return e(n)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(n){let s=e(n);return s===null&&Bs("THREE.WebGLRenderer: "+n+" extension not supported."),s}}}function x0(i,t,e,n){let s={},r=new WeakMap;function a(u){let d=u.target;d.index!==null&&t.remove(d.index);for(let g in d.attributes)t.remove(d.attributes[g]);d.removeEventListener("dispose",a),delete s[d.id];let f=r.get(d);f&&(t.remove(f),r.delete(d)),n.releaseStatesOfGeometry(d),d.isInstancedBufferGeometry===!0&&delete d._maxInstanceCount,e.memory.geometries--}function o(u,d){return s[d.id]===!0||(d.addEventListener("dispose",a),s[d.id]=!0,e.memory.geometries++),d}function c(u){let d=u.attributes;for(let f in d)t.update(d[f],i.ARRAY_BUFFER)}function l(u){let d=[],f=u.index,g=u.attributes.position,x=0;if(f!==null){let w=f.array;x=f.version;for(let _=0,v=w.length;_<v;_+=3){let y=w[_+0],E=w[_+1],A=w[_+2];d.push(y,E,E,A,A,y)}}else if(g!==void 0){let w=g.array;x=g.version;for(let _=0,v=w.length/3-1;_<v;_+=3){let y=_+0,E=_+1,A=_+2;d.push(y,E,E,A,A,y)}}else return;let m=new(sc(d)?Sr:Di)(d,1);m.version=x;let p=r.get(u);p&&t.remove(p),r.set(u,m)}function h(u){let d=r.get(u);if(d){let f=u.index;f!==null&&d.version<f.version&&l(u)}else l(u);return r.get(u)}return{get:o,update:c,getWireframeAttribute:h}}function _0(i,t,e){let n;function s(d){n=d}let r,a;function o(d){r=d.type,a=d.bytesPerElement}function c(d,f){i.drawElements(n,f,r,d*a),e.update(f,n,1)}function l(d,f,g){g!==0&&(i.drawElementsInstanced(n,f,r,d*a,g),e.update(f,n,g))}function h(d,f,g){if(g===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,f,0,r,d,0,g);let m=0;for(let p=0;p<g;p++)m+=f[p];e.update(m,n,1)}function u(d,f,g,x){if(g===0)return;let m=t.get("WEBGL_multi_draw");if(m===null)for(let p=0;p<d.length;p++)l(d[p]/a,f[p],x[p]);else{m.multiDrawElementsInstancedWEBGL(n,f,0,r,d,0,x,0,g);let p=0;for(let w=0;w<g;w++)p+=f[w]*x[w];e.update(p,n,1)}}this.setMode=s,this.setIndex=o,this.render=c,this.renderInstances=l,this.renderMultiDraw=h,this.renderMultiDrawInstances=u}function y0(i){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(e.calls++,a){case i.TRIANGLES:e.triangles+=o*(r/3);break;case i.LINES:e.lines+=o*(r/2);break;case i.LINE_STRIP:e.lines+=o*(r-1);break;case i.LINE_LOOP:e.lines+=o*r;break;case i.POINTS:e.points+=o*r;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",a);break}}function s(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:s,update:n}}function M0(i,t,e){let n=new WeakMap,s=new re;function r(a,o,c){let l=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=h!==void 0?h.length:0,d=n.get(o);if(d===void 0||d.count!==u){let S=function(){A.dispose(),n.delete(o),o.removeEventListener("dispose",S)};d!==void 0&&d.texture.dispose();let f=o.morphAttributes.position!==void 0,g=o.morphAttributes.normal!==void 0,x=o.morphAttributes.color!==void 0,m=o.morphAttributes.position||[],p=o.morphAttributes.normal||[],w=o.morphAttributes.color||[],_=0;f===!0&&(_=1),g===!0&&(_=2),x===!0&&(_=3);let v=o.attributes.position.count*_,y=1;v>t.maxTextureSize&&(y=Math.ceil(v/t.maxTextureSize),v=t.maxTextureSize);let E=new Float32Array(v*y*4*u),A=new rs(E,v,y,u);A.type=tn,A.needsUpdate=!0;let P=_*4;for(let b=0;b<u;b++){let R=m[b],L=p[b],D=w[b],I=v*y*4*b;for(let N=0;N<R.count;N++){let O=N*P;f===!0&&(s.fromBufferAttribute(R,N),E[I+O+0]=s.x,E[I+O+1]=s.y,E[I+O+2]=s.z,E[I+O+3]=0),g===!0&&(s.fromBufferAttribute(L,N),E[I+O+4]=s.x,E[I+O+5]=s.y,E[I+O+6]=s.z,E[I+O+7]=0),x===!0&&(s.fromBufferAttribute(D,N),E[I+O+8]=s.x,E[I+O+9]=s.y,E[I+O+10]=s.z,E[I+O+11]=D.itemSize===4?s.w:1)}}d={count:u,texture:A,size:new Yt(v,y)},n.set(o,d),o.addEventListener("dispose",S)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)c.getUniforms().setValue(i,"morphTexture",a.morphTexture,e);else{let f=0;for(let x=0;x<l.length;x++)f+=l[x];let g=o.morphTargetsRelative?1:1-f;c.getUniforms().setValue(i,"morphTargetBaseInfluence",g),c.getUniforms().setValue(i,"morphTargetInfluences",l)}c.getUniforms().setValue(i,"morphTargetsTexture",d.texture,e),c.getUniforms().setValue(i,"morphTargetsTextureSize",d.size)}return{update:r}}function S0(i,t,e,n){let s=new WeakMap;function r(c){let l=n.render.frame,h=c.geometry,u=t.get(c,h);if(s.get(u)!==l&&(t.update(u),s.set(u,l)),c.isInstancedMesh&&(c.hasEventListener("dispose",o)===!1&&c.addEventListener("dispose",o),s.get(c)!==l&&(e.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,i.ARRAY_BUFFER),s.set(c,l))),c.isSkinnedMesh){let d=c.skeleton;s.get(d)!==l&&(d.update(),s.set(d,l))}return u}function a(){s=new WeakMap}function o(c){let l=c.target;l.removeEventListener("dispose",o),e.remove(l.instanceMatrix),l.instanceColor!==null&&e.remove(l.instanceColor)}return{update:r,dispose:a}}var Eu=new Ve,lu=new $n(1,1),Au=new rs,Cu=new Vs,Ru=new br,cu=[],hu=[],uu=new Float32Array(16),du=new Float32Array(9),fu=new Float32Array(4);function Js(i,t,e){let n=i[0];if(n<=0||n>0)return i;let s=t*e,r=cu[s];if(r===void 0&&(r=new Float32Array(s),cu[s]=r),t!==0){n.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,i[a].toArray(r,o)}return r}function Ie(i,t){if(i.length!==t.length)return!1;for(let e=0,n=i.length;e<n;e++)if(i[e]!==t[e])return!1;return!0}function Ne(i,t){for(let e=0,n=t.length;e<n;e++)i[e]=t[e]}function Bo(i,t){let e=hu[t];e===void 0&&(e=new Int32Array(t),hu[t]=e);for(let n=0;n!==t;++n)e[n]=i.allocateTextureUnit();return e}function b0(i,t){let e=this.cache;e[0]!==t&&(i.uniform1f(this.addr,t),e[0]=t)}function w0(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Ie(e,t))return;i.uniform2fv(this.addr,t),Ne(e,t)}}function T0(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(i.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(Ie(e,t))return;i.uniform3fv(this.addr,t),Ne(e,t)}}function E0(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Ie(e,t))return;i.uniform4fv(this.addr,t),Ne(e,t)}}function A0(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(Ie(e,t))return;i.uniformMatrix2fv(this.addr,!1,t),Ne(e,t)}else{if(Ie(e,n))return;fu.set(n),i.uniformMatrix2fv(this.addr,!1,fu),Ne(e,n)}}function C0(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(Ie(e,t))return;i.uniformMatrix3fv(this.addr,!1,t),Ne(e,t)}else{if(Ie(e,n))return;du.set(n),i.uniformMatrix3fv(this.addr,!1,du),Ne(e,n)}}function R0(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(Ie(e,t))return;i.uniformMatrix4fv(this.addr,!1,t),Ne(e,t)}else{if(Ie(e,n))return;uu.set(n),i.uniformMatrix4fv(this.addr,!1,uu),Ne(e,n)}}function P0(i,t){let e=this.cache;e[0]!==t&&(i.uniform1i(this.addr,t),e[0]=t)}function I0(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Ie(e,t))return;i.uniform2iv(this.addr,t),Ne(e,t)}}function N0(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Ie(e,t))return;i.uniform3iv(this.addr,t),Ne(e,t)}}function L0(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Ie(e,t))return;i.uniform4iv(this.addr,t),Ne(e,t)}}function D0(i,t){let e=this.cache;e[0]!==t&&(i.uniform1ui(this.addr,t),e[0]=t)}function U0(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Ie(e,t))return;i.uniform2uiv(this.addr,t),Ne(e,t)}}function F0(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Ie(e,t))return;i.uniform3uiv(this.addr,t),Ne(e,t)}}function z0(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Ie(e,t))return;i.uniform4uiv(this.addr,t),Ne(e,t)}}function O0(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?(lu.compareFunction=us,r=lu):r=Eu,e.setTexture2D(t||r,s)}function B0(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture3D(t||Cu,s)}function k0(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTextureCube(t||Ru,s)}function V0(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture2DArray(t||Au,s)}function H0(i){switch(i){case 5126:return b0;case 35664:return w0;case 35665:return T0;case 35666:return E0;case 35674:return A0;case 35675:return C0;case 35676:return R0;case 5124:case 35670:return P0;case 35667:case 35671:return I0;case 35668:case 35672:return N0;case 35669:case 35673:return L0;case 5125:return D0;case 36294:return U0;case 36295:return F0;case 36296:return z0;case 35678:case 36198:case 36298:case 36306:case 35682:return O0;case 35679:case 36299:case 36307:return B0;case 35680:case 36300:case 36308:case 36293:return k0;case 36289:case 36303:case 36311:case 36292:return V0}}function G0(i,t){i.uniform1fv(this.addr,t)}function W0(i,t){let e=Js(t,this.size,2);i.uniform2fv(this.addr,e)}function X0(i,t){let e=Js(t,this.size,3);i.uniform3fv(this.addr,e)}function q0(i,t){let e=Js(t,this.size,4);i.uniform4fv(this.addr,e)}function Y0(i,t){let e=Js(t,this.size,4);i.uniformMatrix2fv(this.addr,!1,e)}function Z0(i,t){let e=Js(t,this.size,9);i.uniformMatrix3fv(this.addr,!1,e)}function $0(i,t){let e=Js(t,this.size,16);i.uniformMatrix4fv(this.addr,!1,e)}function K0(i,t){i.uniform1iv(this.addr,t)}function J0(i,t){i.uniform2iv(this.addr,t)}function Q0(i,t){i.uniform3iv(this.addr,t)}function j0(i,t){i.uniform4iv(this.addr,t)}function tg(i,t){i.uniform1uiv(this.addr,t)}function eg(i,t){i.uniform2uiv(this.addr,t)}function ng(i,t){i.uniform3uiv(this.addr,t)}function ig(i,t){i.uniform4uiv(this.addr,t)}function sg(i,t,e){let n=this.cache,s=t.length,r=Bo(e,s);Ie(n,r)||(i.uniform1iv(this.addr,r),Ne(n,r));for(let a=0;a!==s;++a)e.setTexture2D(t[a]||Eu,r[a])}function rg(i,t,e){let n=this.cache,s=t.length,r=Bo(e,s);Ie(n,r)||(i.uniform1iv(this.addr,r),Ne(n,r));for(let a=0;a!==s;++a)e.setTexture3D(t[a]||Cu,r[a])}function ag(i,t,e){let n=this.cache,s=t.length,r=Bo(e,s);Ie(n,r)||(i.uniform1iv(this.addr,r),Ne(n,r));for(let a=0;a!==s;++a)e.setTextureCube(t[a]||Ru,r[a])}function og(i,t,e){let n=this.cache,s=t.length,r=Bo(e,s);Ie(n,r)||(i.uniform1iv(this.addr,r),Ne(n,r));for(let a=0;a!==s;++a)e.setTexture2DArray(t[a]||Au,r[a])}function lg(i){switch(i){case 5126:return G0;case 35664:return W0;case 35665:return X0;case 35666:return q0;case 35674:return Y0;case 35675:return Z0;case 35676:return $0;case 5124:case 35670:return K0;case 35667:case 35671:return J0;case 35668:case 35672:return Q0;case 35669:case 35673:return j0;case 5125:return tg;case 36294:return eg;case 36295:return ng;case 36296:return ig;case 35678:case 36198:case 36298:case 36306:case 35682:return sg;case 35679:case 36299:case 36307:return rg;case 35680:case 36300:case 36308:case 36293:return ag;case 36289:case 36303:case 36311:case 36292:return og}}var gc=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.setValue=H0(e.type)}},vc=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=lg(e.type)}},xc=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,n){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(t,e[o.id],n)}}},mc=/(\w+)(\])?(\[|\.)?/g;function pu(i,t){i.seq.push(t),i.map[t.id]=t}function cg(i,t,e){let n=i.name,s=n.length;for(mc.lastIndex=0;;){let r=mc.exec(n),a=mc.lastIndex,o=r[1],c=r[2]==="]",l=r[3];if(c&&(o=o|0),l===void 0||l==="["&&a+2===s){pu(e,l===void 0?new gc(o,i,t):new vc(o,i,t));break}else{let u=e.map[o];u===void 0&&(u=new xc(o),pu(e,u)),e=u}}}var Ks=class{constructor(t,e){this.seq=[],this.map={};let n=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let s=0;s<n;++s){let r=t.getActiveUniform(e,s),a=t.getUniformLocation(e,r.name);cg(r,a,this)}}setValue(t,e,n,s){let r=this.map[e];r!==void 0&&r.setValue(t,n,s)}setOptional(t,e,n){let s=e[n];s!==void 0&&this.setValue(t,n,s)}static upload(t,e,n,s){for(let r=0,a=e.length;r!==a;++r){let o=e[r],c=n[o.id];c.needsUpdate!==!1&&o.setValue(t,c.value,s)}}static seqWithValue(t,e){let n=[];for(let s=0,r=t.length;s!==r;++s){let a=t[s];a.id in e&&n.push(a)}return n}};function mu(i,t,e){let n=i.createShader(t);return i.shaderSource(n,e),i.compileShader(n),n}var hg=37297,ug=0;function dg(i,t){let e=i.split(`
`),n=[],s=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=s;a<r;a++){let o=a+1;n.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return n.join(`
`)}var gu=new Xt;function fg(i){ie._getMatrix(gu,ie.workingColorSpace,i);let t=`mat3( ${gu.elements.map(e=>e.toFixed(4))} )`;switch(ie.getTransfer(i)){case vr:return[t,"LinearTransferOETF"];case oe:return[t,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",i),[t,"LinearTransferOETF"]}}function vu(i,t,e){let n=i.getShaderParameter(t,i.COMPILE_STATUS),r=(i.getShaderInfoLog(t)||"").trim();if(n&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+dg(i.getShaderSource(t),o)}else return r}function pg(i,t){let e=fg(t);return[`vec4 ${i}( vec4 value ) {`,`	return ${e[1]}( vec4( value.rgb * ${e[0]}, value.a ) );`,"}"].join(`
`)}function mg(i,t){let e;switch(t){case Nh:e="Linear";break;case Lh:e="Reinhard";break;case Dh:e="Cineon";break;case Uh:e="ACESFilmic";break;case zh:e="AgX";break;case Oh:e="Neutral";break;case Fh:e="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",t),e="Linear"}return"vec3 "+i+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var Fo=new G;function gg(){ie.getLuminanceCoefficients(Fo);let i=Fo.x.toFixed(4),t=Fo.y.toFixed(4),e=Fo.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function vg(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Ur).join(`
`)}function xg(i){let t=[];for(let e in i){let n=i[e];n!==!1&&t.push("#define "+e+" "+n)}return t.join(`
`)}function _g(i,t){let e={},n=i.getProgramParameter(t,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){let r=i.getActiveAttrib(t,s),a=r.name,o=1;r.type===i.FLOAT_MAT2&&(o=2),r.type===i.FLOAT_MAT3&&(o=3),r.type===i.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:i.getAttribLocation(t,a),locationSize:o}}return e}function Ur(i){return i!==""}function xu(i,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return i.replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows)}function _u(i,t){return i.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var yg=/^[ \t]*#include +<([\w\d./]+)>/gm;function _c(i){return i.replace(yg,Sg)}var Mg=new Map;function Sg(i,t){let e=Zt[t];if(e===void 0){let n=Mg.get(t);if(n!==void 0)e=Zt[n],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',t,n);else throw new Error("Can not resolve #include <"+t+">")}return _c(e)}var bg=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function yu(i){return i.replace(bg,wg)}function wg(i,t,e,n){let s="";for(let r=parseInt(t);r<parseInt(e);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Mu(i){let t=`precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;return i.precision==="highp"?t+=`
#define HIGH_PRECISION`:i.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}function Tg(i){let t="SHADOWMAP_TYPE_BASIC";return i.shadowMapType===Xl?t="SHADOWMAP_TYPE_PCF":i.shadowMapType===ph?t="SHADOWMAP_TYPE_PCF_SOFT":i.shadowMapType===Kn&&(t="SHADOWMAP_TYPE_VSM"),t}function Eg(i){let t="ENVMAP_TYPE_CUBE";if(i.envMap)switch(i.envMapMode){case cs:case hs:t="ENVMAP_TYPE_CUBE";break;case Cr:t="ENVMAP_TYPE_CUBE_UV";break}return t}function Ag(i){let t="ENVMAP_MODE_REFLECTION";return i.envMap&&i.envMapMode===hs&&(t="ENVMAP_MODE_REFRACTION"),t}function Cg(i){let t="ENVMAP_BLENDING_NONE";if(i.envMap)switch(i.combine){case $l:t="ENVMAP_BLENDING_MULTIPLY";break;case Ph:t="ENVMAP_BLENDING_MIX";break;case Ih:t="ENVMAP_BLENDING_ADD";break}return t}function Rg(i){let t=i.envMapCubeUVHeight;if(t===null)return null;let e=Math.log2(t)-2,n=1/t;return{texelWidth:1/(3*Math.max(Math.pow(2,e),112)),texelHeight:n,maxMip:e}}function Pg(i,t,e,n){let s=i.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,c=Tg(e),l=Eg(e),h=Ag(e),u=Cg(e),d=Rg(e),f=vg(e),g=xg(r),x=s.createProgram(),m,p,w=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,g].filter(Ur).join(`
`),m.length>0&&(m+=`
`),p=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,g].filter(Ur).join(`
`),p.length>0&&(p+=`
`)):(m=[Mu(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,g,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+c:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Ur).join(`
`),p=[Mu(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,g,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+l:"",e.envMap?"#define "+h:"",e.envMap?"#define "+u:"",d?"#define CUBEUV_TEXEL_WIDTH "+d.texelWidth:"",d?"#define CUBEUV_TEXEL_HEIGHT "+d.texelHeight:"",d?"#define CUBEUV_MAX_MIP "+d.maxMip+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor||e.batchingColor?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+c:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==kn?"#define TONE_MAPPING":"",e.toneMapping!==kn?Zt.tonemapping_pars_fragment:"",e.toneMapping!==kn?mg("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",Zt.colorspace_pars_fragment,pg("linearToOutputTexel",e.outputColorSpace),gg(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(Ur).join(`
`)),a=_c(a),a=xu(a,e),a=_u(a,e),o=_c(o),o=xu(o,e),o=_u(o,e),a=yu(a),o=yu(o),e.isRawShaderMaterial!==!0&&(w=`#version 300 es
`,m=[f,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+m,p=["#define varying in",e.glslVersion===An?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===An?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p);let _=w+m+a,v=w+p+o,y=mu(s,s.VERTEX_SHADER,_),E=mu(s,s.FRAGMENT_SHADER,v);s.attachShader(x,y),s.attachShader(x,E),e.index0AttributeName!==void 0?s.bindAttribLocation(x,0,e.index0AttributeName):e.morphTargets===!0&&s.bindAttribLocation(x,0,"position"),s.linkProgram(x);function A(R){if(i.debug.checkShaderErrors){let L=s.getProgramInfoLog(x)||"",D=s.getShaderInfoLog(y)||"",I=s.getShaderInfoLog(E)||"",N=L.trim(),O=D.trim(),X=I.trim(),B=!0,Q=!0;if(s.getProgramParameter(x,s.LINK_STATUS)===!1)if(B=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,x,y,E);else{let j=vu(s,y,"vertex"),st=vu(s,E,"fragment");console.error("THREE.WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(x,s.VALIDATE_STATUS)+`

Material Name: `+R.name+`
Material Type: `+R.type+`

Program Info Log: `+N+`
`+j+`
`+st)}else N!==""?console.warn("THREE.WebGLProgram: Program Info Log:",N):(O===""||X==="")&&(Q=!1);Q&&(R.diagnostics={runnable:B,programLog:N,vertexShader:{log:O,prefix:m},fragmentShader:{log:X,prefix:p}})}s.deleteShader(y),s.deleteShader(E),P=new Ks(s,x),S=_g(s,x)}let P;this.getUniforms=function(){return P===void 0&&A(this),P};let S;this.getAttributes=function(){return S===void 0&&A(this),S};let b=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return b===!1&&(b=s.getProgramParameter(x,hg)),b},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(x),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=ug++,this.cacheKey=t,this.usedTimes=1,this.program=x,this.vertexShader=y,this.fragmentShader=E,this}var Ig=0,yc=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t){let e=t.vertexShader,n=t.fragmentShader,s=this._getShaderStage(e),r=this._getShaderStage(n),a=this._getShaderCacheForMaterial(t);return a.has(s)===!1&&(a.add(s),s.usedTimes++),a.has(r)===!1&&(a.add(r),r.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let n of e)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(t),this}getVertexShaderID(t){return this._getShaderStage(t.vertexShader).id}getFragmentShaderID(t){return this._getShaderStage(t.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,n=e.get(t);return n===void 0&&(n=new Set,e.set(t,n)),n}_getShaderStage(t){let e=this.shaderCache,n=e.get(t);return n===void 0&&(n=new Mc(t),e.set(t,n)),n}},Mc=class{constructor(t){this.id=Ig++,this.code=t,this.usedTimes=0}};function Ng(i,t,e,n,s,r,a){let o=new yr,c=new yc,l=new Set,h=[],u=s.logarithmicDepthBuffer,d=s.vertexTextures,f=s.precision,g={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function x(S){return l.add(S),S===0?"uv":`uv${S}`}function m(S,b,R,L,D){let I=L.fog,N=D.geometry,O=S.isMeshStandardMaterial?L.environment:null,X=(S.isMeshStandardMaterial?e:t).get(S.envMap||O),B=X&&X.mapping===Cr?X.image.height:null,Q=g[S.type];S.precision!==null&&(f=s.getMaxPrecision(S.precision),f!==S.precision&&console.warn("THREE.WebGLProgram.getParameters:",S.precision,"not supported, using",f,"instead."));let j=N.morphAttributes.position||N.morphAttributes.normal||N.morphAttributes.color,st=j!==void 0?j.length:0,pt=0;N.morphAttributes.position!==void 0&&(pt=1),N.morphAttributes.normal!==void 0&&(pt=2),N.morphAttributes.color!==void 0&&(pt=3);let Rt,Pt,kt,J;if(Q){let Kt=Jn[Q];Rt=Kt.vertexShader,Pt=Kt.fragmentShader}else Rt=S.vertexShader,Pt=S.fragmentShader,c.update(S),kt=c.getVertexShaderID(S),J=c.getFragmentShaderID(S);let nt=i.getRenderTarget(),gt=i.state.buffers.depth.getReversed(),Nt=D.isInstancedMesh===!0,At=D.isBatchedMesh===!0,qt=!!S.map,_e=!!S.matcap,U=!!X,ge=!!S.aoMap,Vt=!!S.lightMap,Dt=!!S.bumpMap,Et=!!S.normalMap,ce=!!S.displacementMap,wt=!!S.emissiveMap,Gt=!!S.metalnessMap,Ae=!!S.roughnessMap,H=S.anisotropy>0,T=S.clearcoat>0,M=S.dispersion>0,F=S.iridescence>0,k=S.sheen>0,W=S.transmission>0,V=H&&!!S.anisotropyMap,tt=T&&!!S.clearcoatMap,ot=T&&!!S.clearcoatNormalMap,ht=T&&!!S.clearcoatRoughnessMap,dt=F&&!!S.iridescenceMap,it=F&&!!S.iridescenceThicknessMap,ct=k&&!!S.sheenColorMap,St=k&&!!S.sheenRoughnessMap,ft=!!S.specularMap,et=!!S.specularColorMap,_t=!!S.specularIntensityMap,z=W&&!!S.transmissionMap,rt=W&&!!S.thicknessMap,lt=!!S.gradientMap,yt=!!S.alphaMap,at=S.alphaTest>0,K=!!S.alphaHash,Mt=!!S.extensions,Lt=kn;S.toneMapped&&(nt===null||nt.isXRRenderTarget===!0)&&(Lt=i.toneMapping);let zt={shaderID:Q,shaderType:S.type,shaderName:S.name,vertexShader:Rt,fragmentShader:Pt,defines:S.defines,customVertexShaderID:kt,customFragmentShaderID:J,isRawShaderMaterial:S.isRawShaderMaterial===!0,glslVersion:S.glslVersion,precision:f,batching:At,batchingColor:At&&D._colorsTexture!==null,instancing:Nt,instancingColor:Nt&&D.instanceColor!==null,instancingMorph:Nt&&D.morphTexture!==null,supportsVertexTextures:d,outputColorSpace:nt===null?i.outputColorSpace:nt.isXRRenderTarget===!0?nt.texture.colorSpace:mi,alphaToCoverage:!!S.alphaToCoverage,map:qt,matcap:_e,envMap:U,envMapMode:U&&X.mapping,envMapCubeUVHeight:B,aoMap:ge,lightMap:Vt,bumpMap:Dt,normalMap:Et,displacementMap:d&&ce,emissiveMap:wt,normalMapObjectSpace:Et&&S.normalMapType===Gh,normalMapTangentSpace:Et&&S.normalMapType===Hh,metalnessMap:Gt,roughnessMap:Ae,anisotropy:H,anisotropyMap:V,clearcoat:T,clearcoatMap:tt,clearcoatNormalMap:ot,clearcoatRoughnessMap:ht,dispersion:M,iridescence:F,iridescenceMap:dt,iridescenceThicknessMap:it,sheen:k,sheenColorMap:ct,sheenRoughnessMap:St,specularMap:ft,specularColorMap:et,specularIntensityMap:_t,transmission:W,transmissionMap:z,thicknessMap:rt,gradientMap:lt,opaque:S.transparent===!1&&S.blending===fi&&S.alphaToCoverage===!1,alphaMap:yt,alphaTest:at,alphaHash:K,combine:S.combine,mapUv:qt&&x(S.map.channel),aoMapUv:ge&&x(S.aoMap.channel),lightMapUv:Vt&&x(S.lightMap.channel),bumpMapUv:Dt&&x(S.bumpMap.channel),normalMapUv:Et&&x(S.normalMap.channel),displacementMapUv:ce&&x(S.displacementMap.channel),emissiveMapUv:wt&&x(S.emissiveMap.channel),metalnessMapUv:Gt&&x(S.metalnessMap.channel),roughnessMapUv:Ae&&x(S.roughnessMap.channel),anisotropyMapUv:V&&x(S.anisotropyMap.channel),clearcoatMapUv:tt&&x(S.clearcoatMap.channel),clearcoatNormalMapUv:ot&&x(S.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:ht&&x(S.clearcoatRoughnessMap.channel),iridescenceMapUv:dt&&x(S.iridescenceMap.channel),iridescenceThicknessMapUv:it&&x(S.iridescenceThicknessMap.channel),sheenColorMapUv:ct&&x(S.sheenColorMap.channel),sheenRoughnessMapUv:St&&x(S.sheenRoughnessMap.channel),specularMapUv:ft&&x(S.specularMap.channel),specularColorMapUv:et&&x(S.specularColorMap.channel),specularIntensityMapUv:_t&&x(S.specularIntensityMap.channel),transmissionMapUv:z&&x(S.transmissionMap.channel),thicknessMapUv:rt&&x(S.thicknessMap.channel),alphaMapUv:yt&&x(S.alphaMap.channel),vertexTangents:!!N.attributes.tangent&&(Et||H),vertexColors:S.vertexColors,vertexAlphas:S.vertexColors===!0&&!!N.attributes.color&&N.attributes.color.itemSize===4,pointsUvs:D.isPoints===!0&&!!N.attributes.uv&&(qt||yt),fog:!!I,useFog:S.fog===!0,fogExp2:!!I&&I.isFogExp2,flatShading:S.flatShading===!0&&S.wireframe===!1,sizeAttenuation:S.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:gt,skinning:D.isSkinnedMesh===!0,morphTargets:N.morphAttributes.position!==void 0,morphNormals:N.morphAttributes.normal!==void 0,morphColors:N.morphAttributes.color!==void 0,morphTargetsCount:st,morphTextureStride:pt,numDirLights:b.directional.length,numPointLights:b.point.length,numSpotLights:b.spot.length,numSpotLightMaps:b.spotLightMap.length,numRectAreaLights:b.rectArea.length,numHemiLights:b.hemi.length,numDirLightShadows:b.directionalShadowMap.length,numPointLightShadows:b.pointShadowMap.length,numSpotLightShadows:b.spotShadowMap.length,numSpotLightShadowsWithMaps:b.numSpotLightShadowsWithMaps,numLightProbes:b.numLightProbes,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:S.dithering,shadowMapEnabled:i.shadowMap.enabled&&R.length>0,shadowMapType:i.shadowMap.type,toneMapping:Lt,decodeVideoTexture:qt&&S.map.isVideoTexture===!0&&ie.getTransfer(S.map.colorSpace)===oe,decodeVideoTextureEmissive:wt&&S.emissiveMap.isVideoTexture===!0&&ie.getTransfer(S.emissiveMap.colorSpace)===oe,premultipliedAlpha:S.premultipliedAlpha,doubleSided:S.side===pe,flipSided:S.side===He,useDepthPacking:S.depthPacking>=0,depthPacking:S.depthPacking||0,index0AttributeName:S.index0AttributeName,extensionClipCullDistance:Mt&&S.extensions.clipCullDistance===!0&&n.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Mt&&S.extensions.multiDraw===!0||At)&&n.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:n.has("KHR_parallel_shader_compile"),customProgramCacheKey:S.customProgramCacheKey()};return zt.vertexUv1s=l.has(1),zt.vertexUv2s=l.has(2),zt.vertexUv3s=l.has(3),l.clear(),zt}function p(S){let b=[];if(S.shaderID?b.push(S.shaderID):(b.push(S.customVertexShaderID),b.push(S.customFragmentShaderID)),S.defines!==void 0)for(let R in S.defines)b.push(R),b.push(S.defines[R]);return S.isRawShaderMaterial===!1&&(w(b,S),_(b,S),b.push(i.outputColorSpace)),b.push(S.customProgramCacheKey),b.join()}function w(S,b){S.push(b.precision),S.push(b.outputColorSpace),S.push(b.envMapMode),S.push(b.envMapCubeUVHeight),S.push(b.mapUv),S.push(b.alphaMapUv),S.push(b.lightMapUv),S.push(b.aoMapUv),S.push(b.bumpMapUv),S.push(b.normalMapUv),S.push(b.displacementMapUv),S.push(b.emissiveMapUv),S.push(b.metalnessMapUv),S.push(b.roughnessMapUv),S.push(b.anisotropyMapUv),S.push(b.clearcoatMapUv),S.push(b.clearcoatNormalMapUv),S.push(b.clearcoatRoughnessMapUv),S.push(b.iridescenceMapUv),S.push(b.iridescenceThicknessMapUv),S.push(b.sheenColorMapUv),S.push(b.sheenRoughnessMapUv),S.push(b.specularMapUv),S.push(b.specularColorMapUv),S.push(b.specularIntensityMapUv),S.push(b.transmissionMapUv),S.push(b.thicknessMapUv),S.push(b.combine),S.push(b.fogExp2),S.push(b.sizeAttenuation),S.push(b.morphTargetsCount),S.push(b.morphAttributeCount),S.push(b.numDirLights),S.push(b.numPointLights),S.push(b.numSpotLights),S.push(b.numSpotLightMaps),S.push(b.numHemiLights),S.push(b.numRectAreaLights),S.push(b.numDirLightShadows),S.push(b.numPointLightShadows),S.push(b.numSpotLightShadows),S.push(b.numSpotLightShadowsWithMaps),S.push(b.numLightProbes),S.push(b.shadowMapType),S.push(b.toneMapping),S.push(b.numClippingPlanes),S.push(b.numClipIntersection),S.push(b.depthPacking)}function _(S,b){o.disableAll(),b.supportsVertexTextures&&o.enable(0),b.instancing&&o.enable(1),b.instancingColor&&o.enable(2),b.instancingMorph&&o.enable(3),b.matcap&&o.enable(4),b.envMap&&o.enable(5),b.normalMapObjectSpace&&o.enable(6),b.normalMapTangentSpace&&o.enable(7),b.clearcoat&&o.enable(8),b.iridescence&&o.enable(9),b.alphaTest&&o.enable(10),b.vertexColors&&o.enable(11),b.vertexAlphas&&o.enable(12),b.vertexUv1s&&o.enable(13),b.vertexUv2s&&o.enable(14),b.vertexUv3s&&o.enable(15),b.vertexTangents&&o.enable(16),b.anisotropy&&o.enable(17),b.alphaHash&&o.enable(18),b.batching&&o.enable(19),b.dispersion&&o.enable(20),b.batchingColor&&o.enable(21),b.gradientMap&&o.enable(22),S.push(o.mask),o.disableAll(),b.fog&&o.enable(0),b.useFog&&o.enable(1),b.flatShading&&o.enable(2),b.logarithmicDepthBuffer&&o.enable(3),b.reversedDepthBuffer&&o.enable(4),b.skinning&&o.enable(5),b.morphTargets&&o.enable(6),b.morphNormals&&o.enable(7),b.morphColors&&o.enable(8),b.premultipliedAlpha&&o.enable(9),b.shadowMapEnabled&&o.enable(10),b.doubleSided&&o.enable(11),b.flipSided&&o.enable(12),b.useDepthPacking&&o.enable(13),b.dithering&&o.enable(14),b.transmission&&o.enable(15),b.sheen&&o.enable(16),b.opaque&&o.enable(17),b.pointsUvs&&o.enable(18),b.decodeVideoTexture&&o.enable(19),b.decodeVideoTextureEmissive&&o.enable(20),b.alphaToCoverage&&o.enable(21),S.push(o.mask)}function v(S){let b=g[S.type],R;if(b){let L=Jn[b];R=tu.clone(L.uniforms)}else R=S.uniforms;return R}function y(S,b){let R;for(let L=0,D=h.length;L<D;L++){let I=h[L];if(I.cacheKey===b){R=I,++R.usedTimes;break}}return R===void 0&&(R=new Pg(i,b,S,r),h.push(R)),R}function E(S){if(--S.usedTimes===0){let b=h.indexOf(S);h[b]=h[h.length-1],h.pop(),S.destroy()}}function A(S){c.remove(S)}function P(){c.dispose()}return{getParameters:m,getProgramCacheKey:p,getUniforms:v,acquireProgram:y,releaseProgram:E,releaseShaderCache:A,programs:h,dispose:P}}function Lg(){let i=new WeakMap;function t(a){return i.has(a)}function e(a){let o=i.get(a);return o===void 0&&(o={},i.set(a,o)),o}function n(a){i.delete(a)}function s(a,o,c){i.get(a)[o]=c}function r(){i=new WeakMap}return{has:t,get:e,remove:n,update:s,dispose:r}}function Dg(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.material.id!==t.material.id?i.material.id-t.material.id:i.z!==t.z?i.z-t.z:i.id-t.id}function Su(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.z!==t.z?t.z-i.z:i.id-t.id}function bu(){let i=[],t=0,e=[],n=[],s=[];function r(){t=0,e.length=0,n.length=0,s.length=0}function a(u,d,f,g,x,m){let p=i[t];return p===void 0?(p={id:u.id,object:u,geometry:d,material:f,groupOrder:g,renderOrder:u.renderOrder,z:x,group:m},i[t]=p):(p.id=u.id,p.object=u,p.geometry=d,p.material=f,p.groupOrder=g,p.renderOrder=u.renderOrder,p.z=x,p.group=m),t++,p}function o(u,d,f,g,x,m){let p=a(u,d,f,g,x,m);f.transmission>0?n.push(p):f.transparent===!0?s.push(p):e.push(p)}function c(u,d,f,g,x,m){let p=a(u,d,f,g,x,m);f.transmission>0?n.unshift(p):f.transparent===!0?s.unshift(p):e.unshift(p)}function l(u,d){e.length>1&&e.sort(u||Dg),n.length>1&&n.sort(d||Su),s.length>1&&s.sort(d||Su)}function h(){for(let u=t,d=i.length;u<d;u++){let f=i[u];if(f.id===null)break;f.id=null,f.object=null,f.geometry=null,f.material=null,f.group=null}}return{opaque:e,transmissive:n,transparent:s,init:r,push:o,unshift:c,finish:h,sort:l}}function Ug(){let i=new WeakMap;function t(n,s){let r=i.get(n),a;return r===void 0?(a=new bu,i.set(n,[a])):s>=r.length?(a=new bu,r.push(a)):a=r[s],a}function e(){i=new WeakMap}return{get:t,dispose:e}}function Fg(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"DirectionalLight":e={direction:new G,color:new ee};break;case"SpotLight":e={position:new G,direction:new G,color:new ee,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new G,color:new ee,distance:0,decay:0};break;case"HemisphereLight":e={direction:new G,skyColor:new ee,groundColor:new ee};break;case"RectAreaLight":e={color:new ee,position:new G,halfWidth:new G,halfHeight:new G};break}return i[t.id]=e,e}}}function zg(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Yt};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Yt};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Yt,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[t.id]=e,e}}}var Og=0;function Bg(i,t){return(t.castShadow?2:0)-(i.castShadow?2:0)+(t.map?1:0)-(i.map?1:0)}function kg(i){let t=new Fg,e=zg(),n={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let l=0;l<9;l++)n.probe.push(new G);let s=new G,r=new Wt,a=new Wt;function o(l){let h=0,u=0,d=0;for(let S=0;S<9;S++)n.probe[S].set(0,0,0);let f=0,g=0,x=0,m=0,p=0,w=0,_=0,v=0,y=0,E=0,A=0;l.sort(Bg);for(let S=0,b=l.length;S<b;S++){let R=l[S],L=R.color,D=R.intensity,I=R.distance,N=R.shadow&&R.shadow.map?R.shadow.map.texture:null;if(R.isAmbientLight)h+=L.r*D,u+=L.g*D,d+=L.b*D;else if(R.isLightProbe){for(let O=0;O<9;O++)n.probe[O].addScaledVector(R.sh.coefficients[O],D);A++}else if(R.isDirectionalLight){let O=t.get(R);if(O.color.copy(R.color).multiplyScalar(R.intensity),R.castShadow){let X=R.shadow,B=e.get(R);B.shadowIntensity=X.intensity,B.shadowBias=X.bias,B.shadowNormalBias=X.normalBias,B.shadowRadius=X.radius,B.shadowMapSize=X.mapSize,n.directionalShadow[f]=B,n.directionalShadowMap[f]=N,n.directionalShadowMatrix[f]=R.shadow.matrix,w++}n.directional[f]=O,f++}else if(R.isSpotLight){let O=t.get(R);O.position.setFromMatrixPosition(R.matrixWorld),O.color.copy(L).multiplyScalar(D),O.distance=I,O.coneCos=Math.cos(R.angle),O.penumbraCos=Math.cos(R.angle*(1-R.penumbra)),O.decay=R.decay,n.spot[x]=O;let X=R.shadow;if(R.map&&(n.spotLightMap[y]=R.map,y++,X.updateMatrices(R),R.castShadow&&E++),n.spotLightMatrix[x]=X.matrix,R.castShadow){let B=e.get(R);B.shadowIntensity=X.intensity,B.shadowBias=X.bias,B.shadowNormalBias=X.normalBias,B.shadowRadius=X.radius,B.shadowMapSize=X.mapSize,n.spotShadow[x]=B,n.spotShadowMap[x]=N,v++}x++}else if(R.isRectAreaLight){let O=t.get(R);O.color.copy(L).multiplyScalar(D),O.halfWidth.set(R.width*.5,0,0),O.halfHeight.set(0,R.height*.5,0),n.rectArea[m]=O,m++}else if(R.isPointLight){let O=t.get(R);if(O.color.copy(R.color).multiplyScalar(R.intensity),O.distance=R.distance,O.decay=R.decay,R.castShadow){let X=R.shadow,B=e.get(R);B.shadowIntensity=X.intensity,B.shadowBias=X.bias,B.shadowNormalBias=X.normalBias,B.shadowRadius=X.radius,B.shadowMapSize=X.mapSize,B.shadowCameraNear=X.camera.near,B.shadowCameraFar=X.camera.far,n.pointShadow[g]=B,n.pointShadowMap[g]=N,n.pointShadowMatrix[g]=R.shadow.matrix,_++}n.point[g]=O,g++}else if(R.isHemisphereLight){let O=t.get(R);O.skyColor.copy(R.color).multiplyScalar(D),O.groundColor.copy(R.groundColor).multiplyScalar(D),n.hemi[p]=O,p++}}m>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=mt.LTC_FLOAT_1,n.rectAreaLTC2=mt.LTC_FLOAT_2):(n.rectAreaLTC1=mt.LTC_HALF_1,n.rectAreaLTC2=mt.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=u,n.ambient[2]=d;let P=n.hash;(P.directionalLength!==f||P.pointLength!==g||P.spotLength!==x||P.rectAreaLength!==m||P.hemiLength!==p||P.numDirectionalShadows!==w||P.numPointShadows!==_||P.numSpotShadows!==v||P.numSpotMaps!==y||P.numLightProbes!==A)&&(n.directional.length=f,n.spot.length=x,n.rectArea.length=m,n.point.length=g,n.hemi.length=p,n.directionalShadow.length=w,n.directionalShadowMap.length=w,n.pointShadow.length=_,n.pointShadowMap.length=_,n.spotShadow.length=v,n.spotShadowMap.length=v,n.directionalShadowMatrix.length=w,n.pointShadowMatrix.length=_,n.spotLightMatrix.length=v+y-E,n.spotLightMap.length=y,n.numSpotLightShadowsWithMaps=E,n.numLightProbes=A,P.directionalLength=f,P.pointLength=g,P.spotLength=x,P.rectAreaLength=m,P.hemiLength=p,P.numDirectionalShadows=w,P.numPointShadows=_,P.numSpotShadows=v,P.numSpotMaps=y,P.numLightProbes=A,n.version=Og++)}function c(l,h){let u=0,d=0,f=0,g=0,x=0,m=h.matrixWorldInverse;for(let p=0,w=l.length;p<w;p++){let _=l[p];if(_.isDirectionalLight){let v=n.directional[u];v.direction.setFromMatrixPosition(_.matrixWorld),s.setFromMatrixPosition(_.target.matrixWorld),v.direction.sub(s),v.direction.transformDirection(m),u++}else if(_.isSpotLight){let v=n.spot[f];v.position.setFromMatrixPosition(_.matrixWorld),v.position.applyMatrix4(m),v.direction.setFromMatrixPosition(_.matrixWorld),s.setFromMatrixPosition(_.target.matrixWorld),v.direction.sub(s),v.direction.transformDirection(m),f++}else if(_.isRectAreaLight){let v=n.rectArea[g];v.position.setFromMatrixPosition(_.matrixWorld),v.position.applyMatrix4(m),a.identity(),r.copy(_.matrixWorld),r.premultiply(m),a.extractRotation(r),v.halfWidth.set(_.width*.5,0,0),v.halfHeight.set(0,_.height*.5,0),v.halfWidth.applyMatrix4(a),v.halfHeight.applyMatrix4(a),g++}else if(_.isPointLight){let v=n.point[d];v.position.setFromMatrixPosition(_.matrixWorld),v.position.applyMatrix4(m),d++}else if(_.isHemisphereLight){let v=n.hemi[x];v.direction.setFromMatrixPosition(_.matrixWorld),v.direction.transformDirection(m),x++}}}return{setup:o,setupView:c,state:n}}function wu(i){let t=new kg(i),e=[],n=[];function s(h){l.camera=h,e.length=0,n.length=0}function r(h){e.push(h)}function a(h){n.push(h)}function o(){t.setup(e)}function c(h){t.setupView(e,h)}let l={lightsArray:e,shadowsArray:n,camera:null,lights:t,transmissionRenderTarget:{}};return{init:s,state:l,setupLights:o,setupLightsView:c,pushLight:r,pushShadow:a}}function Vg(i){let t=new WeakMap;function e(s,r=0){let a=t.get(s),o;return a===void 0?(o=new wu(i),t.set(s,[o])):r>=a.length?(o=new wu(i),a.push(o)):o=a[r],o}function n(){t=new WeakMap}return{get:e,dispose:n}}var Hg=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,Gg=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function Wg(i,t,e){let n=new xi,s=new Yt,r=new Yt,a=new re,o=new Ia({depthPacking:Vh}),c=new Na,l={},h=e.maxTextureSize,u={[Bn]:He,[He]:Bn,[pe]:pe},d=new Re({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Yt},radius:{value:4}},vertexShader:Hg,fragmentShader:Gg}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let g=new ue;g.setAttribute("position",new te(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new le(g,d),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Xl;let p=this.type;this.render=function(E,A,P){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||E.length===0)return;let S=i.getRenderTarget(),b=i.getActiveCubeFace(),R=i.getActiveMipmapLevel(),L=i.state;L.setBlending(yi),L.buffers.depth.getReversed()===!0?L.buffers.color.setClear(0,0,0,0):L.buffers.color.setClear(1,1,1,1),L.buffers.depth.setTest(!0),L.setScissorTest(!1);let D=p!==Kn&&this.type===Kn,I=p===Kn&&this.type!==Kn;for(let N=0,O=E.length;N<O;N++){let X=E[N],B=X.shadow;if(B===void 0){console.warn("THREE.WebGLShadowMap:",X,"has no shadow.");continue}if(B.autoUpdate===!1&&B.needsUpdate===!1)continue;s.copy(B.mapSize);let Q=B.getFrameExtents();if(s.multiply(Q),r.copy(B.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/Q.x),s.x=r.x*Q.x,B.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/Q.y),s.y=r.y*Q.y,B.mapSize.y=r.y)),B.map===null||D===!0||I===!0){let st=this.type!==Kn?{minFilter:Pe,magFilter:Pe}:{};B.map!==null&&B.map.dispose(),B.map=new Ze(s.x,s.y,st),B.map.texture.name=X.name+".shadowMap",B.camera.updateProjectionMatrix()}i.setRenderTarget(B.map),i.clear();let j=B.getViewportCount();for(let st=0;st<j;st++){let pt=B.getViewport(st);a.set(r.x*pt.x,r.y*pt.y,r.x*pt.z,r.y*pt.w),L.viewport(a),B.updateMatrices(X,st),n=B.getFrustum(),v(A,P,B.camera,X,this.type)}B.isPointLightShadow!==!0&&this.type===Kn&&w(B,P),B.needsUpdate=!1}p=this.type,m.needsUpdate=!1,i.setRenderTarget(S,b,R)};function w(E,A){let P=t.update(x);d.defines.VSM_SAMPLES!==E.blurSamples&&(d.defines.VSM_SAMPLES=E.blurSamples,f.defines.VSM_SAMPLES=E.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),E.mapPass===null&&(E.mapPass=new Ze(s.x,s.y)),d.uniforms.shadow_pass.value=E.map.texture,d.uniforms.resolution.value=E.mapSize,d.uniforms.radius.value=E.radius,i.setRenderTarget(E.mapPass),i.clear(),i.renderBufferDirect(A,null,P,d,x,null),f.uniforms.shadow_pass.value=E.mapPass.texture,f.uniforms.resolution.value=E.mapSize,f.uniforms.radius.value=E.radius,i.setRenderTarget(E.map),i.clear(),i.renderBufferDirect(A,null,P,f,x,null)}function _(E,A,P,S){let b=null,R=P.isPointLight===!0?E.customDistanceMaterial:E.customDepthMaterial;if(R!==void 0)b=R;else if(b=P.isPointLight===!0?c:o,i.localClippingEnabled&&A.clipShadows===!0&&Array.isArray(A.clippingPlanes)&&A.clippingPlanes.length!==0||A.displacementMap&&A.displacementScale!==0||A.alphaMap&&A.alphaTest>0||A.map&&A.alphaTest>0||A.alphaToCoverage===!0){let L=b.uuid,D=A.uuid,I=l[L];I===void 0&&(I={},l[L]=I);let N=I[D];N===void 0&&(N=b.clone(),I[D]=N,A.addEventListener("dispose",y)),b=N}if(b.visible=A.visible,b.wireframe=A.wireframe,S===Kn?b.side=A.shadowSide!==null?A.shadowSide:A.side:b.side=A.shadowSide!==null?A.shadowSide:u[A.side],b.alphaMap=A.alphaMap,b.alphaTest=A.alphaToCoverage===!0?.5:A.alphaTest,b.map=A.map,b.clipShadows=A.clipShadows,b.clippingPlanes=A.clippingPlanes,b.clipIntersection=A.clipIntersection,b.displacementMap=A.displacementMap,b.displacementScale=A.displacementScale,b.displacementBias=A.displacementBias,b.wireframeLinewidth=A.wireframeLinewidth,b.linewidth=A.linewidth,P.isPointLight===!0&&b.isMeshDistanceMaterial===!0){let L=i.properties.get(b);L.light=P}return b}function v(E,A,P,S,b){if(E.visible===!1)return;if(E.layers.test(A.layers)&&(E.isMesh||E.isLine||E.isPoints)&&(E.castShadow||E.receiveShadow&&b===Kn)&&(!E.frustumCulled||n.intersectsObject(E))){E.modelViewMatrix.multiplyMatrices(P.matrixWorldInverse,E.matrixWorld);let D=t.update(E),I=E.material;if(Array.isArray(I)){let N=D.groups;for(let O=0,X=N.length;O<X;O++){let B=N[O],Q=I[B.materialIndex];if(Q&&Q.visible){let j=_(E,Q,S,b);E.onBeforeShadow(i,E,A,P,D,j,B),i.renderBufferDirect(P,null,D,j,E,B),E.onAfterShadow(i,E,A,P,D,j,B)}}}else if(I.visible){let N=_(E,I,S,b);E.onBeforeShadow(i,E,A,P,D,N,null),i.renderBufferDirect(P,null,D,N,E,null),E.onAfterShadow(i,E,A,P,D,N,null)}}let L=E.children;for(let D=0,I=L.length;D<I;D++)v(L[D],A,P,S,b)}function y(E){E.target.removeEventListener("dispose",y);for(let P in l){let S=l[P],b=E.target.uuid;b in S&&(S[b].dispose(),delete S[b])}}}var Xg={[Ga]:Wa,[Xa]:Za,[qa]:$a,[ss]:Ya,[Wa]:Ga,[Za]:Xa,[$a]:qa,[Ya]:ss};function qg(i,t){function e(){let z=!1,rt=new re,lt=null,yt=new re(0,0,0,0);return{setMask:function(at){lt!==at&&!z&&(i.colorMask(at,at,at,at),lt=at)},setLocked:function(at){z=at},setClear:function(at,K,Mt,Lt,zt){zt===!0&&(at*=Lt,K*=Lt,Mt*=Lt),rt.set(at,K,Mt,Lt),yt.equals(rt)===!1&&(i.clearColor(at,K,Mt,Lt),yt.copy(rt))},reset:function(){z=!1,lt=null,yt.set(-1,0,0,0)}}}function n(){let z=!1,rt=!1,lt=null,yt=null,at=null;return{setReversed:function(K){if(rt!==K){let Mt=t.get("EXT_clip_control");K?Mt.clipControlEXT(Mt.LOWER_LEFT_EXT,Mt.ZERO_TO_ONE_EXT):Mt.clipControlEXT(Mt.LOWER_LEFT_EXT,Mt.NEGATIVE_ONE_TO_ONE_EXT),rt=K;let Lt=at;at=null,this.setClear(Lt)}},getReversed:function(){return rt},setTest:function(K){K?nt(i.DEPTH_TEST):gt(i.DEPTH_TEST)},setMask:function(K){lt!==K&&!z&&(i.depthMask(K),lt=K)},setFunc:function(K){if(rt&&(K=Xg[K]),yt!==K){switch(K){case Ga:i.depthFunc(i.NEVER);break;case Wa:i.depthFunc(i.ALWAYS);break;case Xa:i.depthFunc(i.LESS);break;case ss:i.depthFunc(i.LEQUAL);break;case qa:i.depthFunc(i.EQUAL);break;case Ya:i.depthFunc(i.GEQUAL);break;case Za:i.depthFunc(i.GREATER);break;case $a:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}yt=K}},setLocked:function(K){z=K},setClear:function(K){at!==K&&(rt&&(K=1-K),i.clearDepth(K),at=K)},reset:function(){z=!1,lt=null,yt=null,at=null,rt=!1}}}function s(){let z=!1,rt=null,lt=null,yt=null,at=null,K=null,Mt=null,Lt=null,zt=null;return{setTest:function(Kt){z||(Kt?nt(i.STENCIL_TEST):gt(i.STENCIL_TEST))},setMask:function(Kt){rt!==Kt&&!z&&(i.stencilMask(Kt),rt=Kt)},setFunc:function(Kt,Jt,Ue){(lt!==Kt||yt!==Jt||at!==Ue)&&(i.stencilFunc(Kt,Jt,Ue),lt=Kt,yt=Jt,at=Ue)},setOp:function(Kt,Jt,Ue){(K!==Kt||Mt!==Jt||Lt!==Ue)&&(i.stencilOp(Kt,Jt,Ue),K=Kt,Mt=Jt,Lt=Ue)},setLocked:function(Kt){z=Kt},setClear:function(Kt){zt!==Kt&&(i.clearStencil(Kt),zt=Kt)},reset:function(){z=!1,rt=null,lt=null,yt=null,at=null,K=null,Mt=null,Lt=null,zt=null}}}let r=new e,a=new n,o=new s,c=new WeakMap,l=new WeakMap,h={},u={},d=new WeakMap,f=[],g=null,x=!1,m=null,p=null,w=null,_=null,v=null,y=null,E=null,A=new ee(0,0,0),P=0,S=!1,b=null,R=null,L=null,D=null,I=null,N=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),O=!1,X=0,B=i.getParameter(i.VERSION);B.indexOf("WebGL")!==-1?(X=parseFloat(/^WebGL (\d)/.exec(B)[1]),O=X>=1):B.indexOf("OpenGL ES")!==-1&&(X=parseFloat(/^OpenGL ES (\d)/.exec(B)[1]),O=X>=2);let Q=null,j={},st=i.getParameter(i.SCISSOR_BOX),pt=i.getParameter(i.VIEWPORT),Rt=new re().fromArray(st),Pt=new re().fromArray(pt);function kt(z,rt,lt,yt){let at=new Uint8Array(4),K=i.createTexture();i.bindTexture(z,K),i.texParameteri(z,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(z,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let Mt=0;Mt<lt;Mt++)z===i.TEXTURE_3D||z===i.TEXTURE_2D_ARRAY?i.texImage3D(rt,0,i.RGBA,1,1,yt,0,i.RGBA,i.UNSIGNED_BYTE,at):i.texImage2D(rt+Mt,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,at);return K}let J={};J[i.TEXTURE_2D]=kt(i.TEXTURE_2D,i.TEXTURE_2D,1),J[i.TEXTURE_CUBE_MAP]=kt(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),J[i.TEXTURE_2D_ARRAY]=kt(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),J[i.TEXTURE_3D]=kt(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),nt(i.DEPTH_TEST),a.setFunc(ss),Dt(!1),Et(Wl),nt(i.CULL_FACE),ge(yi);function nt(z){h[z]!==!0&&(i.enable(z),h[z]=!0)}function gt(z){h[z]!==!1&&(i.disable(z),h[z]=!1)}function Nt(z,rt){return u[z]!==rt?(i.bindFramebuffer(z,rt),u[z]=rt,z===i.DRAW_FRAMEBUFFER&&(u[i.FRAMEBUFFER]=rt),z===i.FRAMEBUFFER&&(u[i.DRAW_FRAMEBUFFER]=rt),!0):!1}function At(z,rt){let lt=f,yt=!1;if(z){lt=d.get(rt),lt===void 0&&(lt=[],d.set(rt,lt));let at=z.textures;if(lt.length!==at.length||lt[0]!==i.COLOR_ATTACHMENT0){for(let K=0,Mt=at.length;K<Mt;K++)lt[K]=i.COLOR_ATTACHMENT0+K;lt.length=at.length,yt=!0}}else lt[0]!==i.BACK&&(lt[0]=i.BACK,yt=!0);yt&&i.drawBuffers(lt)}function qt(z){return g!==z?(i.useProgram(z),g=z,!0):!1}let _e={[Li]:i.FUNC_ADD,[mh]:i.FUNC_SUBTRACT,[gh]:i.FUNC_REVERSE_SUBTRACT};_e[vh]=i.MIN,_e[xh]=i.MAX;let U={[Ar]:i.ZERO,[Vi]:i.ONE,[_h]:i.SRC_COLOR,[_a]:i.SRC_ALPHA,[Th]:i.SRC_ALPHA_SATURATE,[bh]:i.DST_COLOR,[Mh]:i.DST_ALPHA,[yh]:i.ONE_MINUS_SRC_COLOR,[ya]:i.ONE_MINUS_SRC_ALPHA,[wh]:i.ONE_MINUS_DST_COLOR,[Sh]:i.ONE_MINUS_DST_ALPHA,[Eh]:i.CONSTANT_COLOR,[Ah]:i.ONE_MINUS_CONSTANT_COLOR,[Ch]:i.CONSTANT_ALPHA,[Rh]:i.ONE_MINUS_CONSTANT_ALPHA};function ge(z,rt,lt,yt,at,K,Mt,Lt,zt,Kt){if(z===yi){x===!0&&(gt(i.BLEND),x=!1);return}if(x===!1&&(nt(i.BLEND),x=!0),z!==Gs){if(z!==m||Kt!==S){if((p!==Li||v!==Li)&&(i.blendEquation(i.FUNC_ADD),p=Li,v=Li),Kt)switch(z){case fi:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case ql:i.blendFunc(i.ONE,i.ONE);break;case Yl:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case Zl:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:console.error("THREE.WebGLState: Invalid blending: ",z);break}else switch(z){case fi:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case ql:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case Yl:console.error("THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Zl:console.error("THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:console.error("THREE.WebGLState: Invalid blending: ",z);break}w=null,_=null,y=null,E=null,A.set(0,0,0),P=0,m=z,S=Kt}return}at=at||rt,K=K||lt,Mt=Mt||yt,(rt!==p||at!==v)&&(i.blendEquationSeparate(_e[rt],_e[at]),p=rt,v=at),(lt!==w||yt!==_||K!==y||Mt!==E)&&(i.blendFuncSeparate(U[lt],U[yt],U[K],U[Mt]),w=lt,_=yt,y=K,E=Mt),(Lt.equals(A)===!1||zt!==P)&&(i.blendColor(Lt.r,Lt.g,Lt.b,zt),A.copy(Lt),P=zt),m=z,S=!1}function Vt(z,rt){z.side===pe?gt(i.CULL_FACE):nt(i.CULL_FACE);let lt=z.side===He;rt&&(lt=!lt),Dt(lt),z.blending===fi&&z.transparent===!1?ge(yi):ge(z.blending,z.blendEquation,z.blendSrc,z.blendDst,z.blendEquationAlpha,z.blendSrcAlpha,z.blendDstAlpha,z.blendColor,z.blendAlpha,z.premultipliedAlpha),a.setFunc(z.depthFunc),a.setTest(z.depthTest),a.setMask(z.depthWrite),r.setMask(z.colorWrite);let yt=z.stencilWrite;o.setTest(yt),yt&&(o.setMask(z.stencilWriteMask),o.setFunc(z.stencilFunc,z.stencilRef,z.stencilFuncMask),o.setOp(z.stencilFail,z.stencilZFail,z.stencilZPass)),wt(z.polygonOffset,z.polygonOffsetFactor,z.polygonOffsetUnits),z.alphaToCoverage===!0?nt(i.SAMPLE_ALPHA_TO_COVERAGE):gt(i.SAMPLE_ALPHA_TO_COVERAGE)}function Dt(z){b!==z&&(z?i.frontFace(i.CW):i.frontFace(i.CCW),b=z)}function Et(z){z!==dh?(nt(i.CULL_FACE),z!==R&&(z===Wl?i.cullFace(i.BACK):z===fh?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):gt(i.CULL_FACE),R=z}function ce(z){z!==L&&(O&&i.lineWidth(z),L=z)}function wt(z,rt,lt){z?(nt(i.POLYGON_OFFSET_FILL),(D!==rt||I!==lt)&&(i.polygonOffset(rt,lt),D=rt,I=lt)):gt(i.POLYGON_OFFSET_FILL)}function Gt(z){z?nt(i.SCISSOR_TEST):gt(i.SCISSOR_TEST)}function Ae(z){z===void 0&&(z=i.TEXTURE0+N-1),Q!==z&&(i.activeTexture(z),Q=z)}function H(z,rt,lt){lt===void 0&&(Q===null?lt=i.TEXTURE0+N-1:lt=Q);let yt=j[lt];yt===void 0&&(yt={type:void 0,texture:void 0},j[lt]=yt),(yt.type!==z||yt.texture!==rt)&&(Q!==lt&&(i.activeTexture(lt),Q=lt),i.bindTexture(z,rt||J[z]),yt.type=z,yt.texture=rt)}function T(){let z=j[Q];z!==void 0&&z.type!==void 0&&(i.bindTexture(z.type,null),z.type=void 0,z.texture=void 0)}function M(){try{i.compressedTexImage2D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function F(){try{i.compressedTexImage3D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function k(){try{i.texSubImage2D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function W(){try{i.texSubImage3D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function V(){try{i.compressedTexSubImage2D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function tt(){try{i.compressedTexSubImage3D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function ot(){try{i.texStorage2D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function ht(){try{i.texStorage3D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function dt(){try{i.texImage2D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function it(){try{i.texImage3D(...arguments)}catch(z){console.error("THREE.WebGLState:",z)}}function ct(z){Rt.equals(z)===!1&&(i.scissor(z.x,z.y,z.z,z.w),Rt.copy(z))}function St(z){Pt.equals(z)===!1&&(i.viewport(z.x,z.y,z.z,z.w),Pt.copy(z))}function ft(z,rt){let lt=l.get(rt);lt===void 0&&(lt=new WeakMap,l.set(rt,lt));let yt=lt.get(z);yt===void 0&&(yt=i.getUniformBlockIndex(rt,z.name),lt.set(z,yt))}function et(z,rt){let yt=l.get(rt).get(z);c.get(rt)!==yt&&(i.uniformBlockBinding(rt,yt,z.__bindingPointIndex),c.set(rt,yt))}function _t(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),a.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),h={},Q=null,j={},u={},d=new WeakMap,f=[],g=null,x=!1,m=null,p=null,w=null,_=null,v=null,y=null,E=null,A=new ee(0,0,0),P=0,S=!1,b=null,R=null,L=null,D=null,I=null,Rt.set(0,0,i.canvas.width,i.canvas.height),Pt.set(0,0,i.canvas.width,i.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:nt,disable:gt,bindFramebuffer:Nt,drawBuffers:At,useProgram:qt,setBlending:ge,setMaterial:Vt,setFlipSided:Dt,setCullFace:Et,setLineWidth:ce,setPolygonOffset:wt,setScissorTest:Gt,activeTexture:Ae,bindTexture:H,unbindTexture:T,compressedTexImage2D:M,compressedTexImage3D:F,texImage2D:dt,texImage3D:it,updateUBOMapping:ft,uniformBlockBinding:et,texStorage2D:ot,texStorage3D:ht,texSubImage2D:k,texSubImage3D:W,compressedTexSubImage2D:V,compressedTexSubImage3D:tt,scissor:ct,viewport:St,reset:_t}}function Yg(i,t,e,n,s,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,c=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),l=new Yt,h=new WeakMap,u,d=new WeakMap,f=!1;try{f=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(T,M){return f?new OffscreenCanvas(T,M):_r("canvas")}function x(T,M,F){let k=1,W=H(T);if((W.width>F||W.height>F)&&(k=F/Math.max(W.width,W.height)),k<1)if(typeof HTMLImageElement<"u"&&T instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&T instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&T instanceof ImageBitmap||typeof VideoFrame<"u"&&T instanceof VideoFrame){let V=Math.floor(k*W.width),tt=Math.floor(k*W.height);u===void 0&&(u=g(V,tt));let ot=M?g(V,tt):u;return ot.width=V,ot.height=tt,ot.getContext("2d").drawImage(T,0,0,V,tt),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+W.width+"x"+W.height+") to ("+V+"x"+tt+")."),ot}else return"data"in T&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+W.width+"x"+W.height+")."),T;return T}function m(T){return T.generateMipmaps}function p(T){i.generateMipmap(T)}function w(T){return T.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:T.isWebGL3DRenderTarget?i.TEXTURE_3D:T.isWebGLArrayRenderTarget||T.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function _(T,M,F,k,W=!1){if(T!==null){if(i[T]!==void 0)return i[T];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+T+"'")}let V=M;if(M===i.RED&&(F===i.FLOAT&&(V=i.R32F),F===i.HALF_FLOAT&&(V=i.R16F),F===i.UNSIGNED_BYTE&&(V=i.R8)),M===i.RED_INTEGER&&(F===i.UNSIGNED_BYTE&&(V=i.R8UI),F===i.UNSIGNED_SHORT&&(V=i.R16UI),F===i.UNSIGNED_INT&&(V=i.R32UI),F===i.BYTE&&(V=i.R8I),F===i.SHORT&&(V=i.R16I),F===i.INT&&(V=i.R32I)),M===i.RG&&(F===i.FLOAT&&(V=i.RG32F),F===i.HALF_FLOAT&&(V=i.RG16F),F===i.UNSIGNED_BYTE&&(V=i.RG8)),M===i.RG_INTEGER&&(F===i.UNSIGNED_BYTE&&(V=i.RG8UI),F===i.UNSIGNED_SHORT&&(V=i.RG16UI),F===i.UNSIGNED_INT&&(V=i.RG32UI),F===i.BYTE&&(V=i.RG8I),F===i.SHORT&&(V=i.RG16I),F===i.INT&&(V=i.RG32I)),M===i.RGB_INTEGER&&(F===i.UNSIGNED_BYTE&&(V=i.RGB8UI),F===i.UNSIGNED_SHORT&&(V=i.RGB16UI),F===i.UNSIGNED_INT&&(V=i.RGB32UI),F===i.BYTE&&(V=i.RGB8I),F===i.SHORT&&(V=i.RGB16I),F===i.INT&&(V=i.RGB32I)),M===i.RGBA_INTEGER&&(F===i.UNSIGNED_BYTE&&(V=i.RGBA8UI),F===i.UNSIGNED_SHORT&&(V=i.RGBA16UI),F===i.UNSIGNED_INT&&(V=i.RGBA32UI),F===i.BYTE&&(V=i.RGBA8I),F===i.SHORT&&(V=i.RGBA16I),F===i.INT&&(V=i.RGBA32I)),M===i.RGB&&(F===i.UNSIGNED_INT_5_9_9_9_REV&&(V=i.RGB9_E5),F===i.UNSIGNED_INT_10F_11F_11F_REV&&(V=i.R11F_G11F_B10F)),M===i.RGBA){let tt=W?vr:ie.getTransfer(k);F===i.FLOAT&&(V=i.RGBA32F),F===i.HALF_FLOAT&&(V=i.RGBA16F),F===i.UNSIGNED_BYTE&&(V=tt===oe?i.SRGB8_ALPHA8:i.RGBA8),F===i.UNSIGNED_SHORT_4_4_4_4&&(V=i.RGBA4),F===i.UNSIGNED_SHORT_5_5_5_1&&(V=i.RGB5_A1)}return(V===i.R16F||V===i.R32F||V===i.RG16F||V===i.RG32F||V===i.RGBA16F||V===i.RGBA32F)&&t.get("EXT_color_buffer_float"),V}function v(T,M){let F;return T?M===null||M===pn||M===Xs?F=i.DEPTH24_STENCIL8:M===tn?F=i.DEPTH32F_STENCIL8:M===Ws&&(F=i.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):M===null||M===pn||M===Xs?F=i.DEPTH_COMPONENT24:M===tn?F=i.DEPTH_COMPONENT32F:M===Ws&&(F=i.DEPTH_COMPONENT16),F}function y(T,M){return m(T)===!0||T.isFramebufferTexture&&T.minFilter!==Pe&&T.minFilter!==ye?Math.log2(Math.max(M.width,M.height))+1:T.mipmaps!==void 0&&T.mipmaps.length>0?T.mipmaps.length:T.isCompressedTexture&&Array.isArray(T.image)?M.mipmaps.length:1}function E(T){let M=T.target;M.removeEventListener("dispose",E),P(M),M.isVideoTexture&&h.delete(M)}function A(T){let M=T.target;M.removeEventListener("dispose",A),b(M)}function P(T){let M=n.get(T);if(M.__webglInit===void 0)return;let F=T.source,k=d.get(F);if(k){let W=k[M.__cacheKey];W.usedTimes--,W.usedTimes===0&&S(T),Object.keys(k).length===0&&d.delete(F)}n.remove(T)}function S(T){let M=n.get(T);i.deleteTexture(M.__webglTexture);let F=T.source,k=d.get(F);delete k[M.__cacheKey],a.memory.textures--}function b(T){let M=n.get(T);if(T.depthTexture&&(T.depthTexture.dispose(),n.remove(T.depthTexture)),T.isWebGLCubeRenderTarget)for(let k=0;k<6;k++){if(Array.isArray(M.__webglFramebuffer[k]))for(let W=0;W<M.__webglFramebuffer[k].length;W++)i.deleteFramebuffer(M.__webglFramebuffer[k][W]);else i.deleteFramebuffer(M.__webglFramebuffer[k]);M.__webglDepthbuffer&&i.deleteRenderbuffer(M.__webglDepthbuffer[k])}else{if(Array.isArray(M.__webglFramebuffer))for(let k=0;k<M.__webglFramebuffer.length;k++)i.deleteFramebuffer(M.__webglFramebuffer[k]);else i.deleteFramebuffer(M.__webglFramebuffer);if(M.__webglDepthbuffer&&i.deleteRenderbuffer(M.__webglDepthbuffer),M.__webglMultisampledFramebuffer&&i.deleteFramebuffer(M.__webglMultisampledFramebuffer),M.__webglColorRenderbuffer)for(let k=0;k<M.__webglColorRenderbuffer.length;k++)M.__webglColorRenderbuffer[k]&&i.deleteRenderbuffer(M.__webglColorRenderbuffer[k]);M.__webglDepthRenderbuffer&&i.deleteRenderbuffer(M.__webglDepthRenderbuffer)}let F=T.textures;for(let k=0,W=F.length;k<W;k++){let V=n.get(F[k]);V.__webglTexture&&(i.deleteTexture(V.__webglTexture),a.memory.textures--),n.remove(F[k])}n.remove(T)}let R=0;function L(){R=0}function D(){let T=R;return T>=s.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+T+" texture units while this GPU supports only "+s.maxTextures),R+=1,T}function I(T){let M=[];return M.push(T.wrapS),M.push(T.wrapT),M.push(T.wrapR||0),M.push(T.magFilter),M.push(T.minFilter),M.push(T.anisotropy),M.push(T.internalFormat),M.push(T.format),M.push(T.type),M.push(T.generateMipmaps),M.push(T.premultiplyAlpha),M.push(T.flipY),M.push(T.unpackAlignment),M.push(T.colorSpace),M.join()}function N(T,M){let F=n.get(T);if(T.isVideoTexture&&Gt(T),T.isRenderTargetTexture===!1&&T.isExternalTexture!==!0&&T.version>0&&F.__version!==T.version){let k=T.image;if(k===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(k.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{J(F,T,M);return}}else T.isExternalTexture&&(F.__webglTexture=T.sourceTexture?T.sourceTexture:null);e.bindTexture(i.TEXTURE_2D,F.__webglTexture,i.TEXTURE0+M)}function O(T,M){let F=n.get(T);if(T.isRenderTargetTexture===!1&&T.version>0&&F.__version!==T.version){J(F,T,M);return}e.bindTexture(i.TEXTURE_2D_ARRAY,F.__webglTexture,i.TEXTURE0+M)}function X(T,M){let F=n.get(T);if(T.isRenderTargetTexture===!1&&T.version>0&&F.__version!==T.version){J(F,T,M);return}e.bindTexture(i.TEXTURE_3D,F.__webglTexture,i.TEXTURE0+M)}function B(T,M){let F=n.get(T);if(T.version>0&&F.__version!==T.version){nt(F,T,M);return}e.bindTexture(i.TEXTURE_CUBE_MAP,F.__webglTexture,i.TEXTURE0+M)}let Q={[pi]:i.REPEAT,[zn]:i.CLAMP_TO_EDGE,[Ma]:i.MIRRORED_REPEAT},j={[Pe]:i.NEAREST,[Bh]:i.NEAREST_MIPMAP_NEAREST,[Rr]:i.NEAREST_MIPMAP_LINEAR,[ye]:i.LINEAR,[Qa]:i.LINEAR_MIPMAP_NEAREST,[Tn]:i.LINEAR_MIPMAP_LINEAR},st={[Wh]:i.NEVER,[Kh]:i.ALWAYS,[Xh]:i.LESS,[us]:i.LEQUAL,[qh]:i.EQUAL,[$h]:i.GEQUAL,[Yh]:i.GREATER,[Zh]:i.NOTEQUAL};function pt(T,M){if(M.type===tn&&t.has("OES_texture_float_linear")===!1&&(M.magFilter===ye||M.magFilter===Qa||M.magFilter===Rr||M.magFilter===Tn||M.minFilter===ye||M.minFilter===Qa||M.minFilter===Rr||M.minFilter===Tn)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),i.texParameteri(T,i.TEXTURE_WRAP_S,Q[M.wrapS]),i.texParameteri(T,i.TEXTURE_WRAP_T,Q[M.wrapT]),(T===i.TEXTURE_3D||T===i.TEXTURE_2D_ARRAY)&&i.texParameteri(T,i.TEXTURE_WRAP_R,Q[M.wrapR]),i.texParameteri(T,i.TEXTURE_MAG_FILTER,j[M.magFilter]),i.texParameteri(T,i.TEXTURE_MIN_FILTER,j[M.minFilter]),M.compareFunction&&(i.texParameteri(T,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(T,i.TEXTURE_COMPARE_FUNC,st[M.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(M.magFilter===Pe||M.minFilter!==Rr&&M.minFilter!==Tn||M.type===tn&&t.has("OES_texture_float_linear")===!1)return;if(M.anisotropy>1||n.get(M).__currentAnisotropy){let F=t.get("EXT_texture_filter_anisotropic");i.texParameterf(T,F.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(M.anisotropy,s.getMaxAnisotropy())),n.get(M).__currentAnisotropy=M.anisotropy}}}function Rt(T,M){let F=!1;T.__webglInit===void 0&&(T.__webglInit=!0,M.addEventListener("dispose",E));let k=M.source,W=d.get(k);W===void 0&&(W={},d.set(k,W));let V=I(M);if(V!==T.__cacheKey){W[V]===void 0&&(W[V]={texture:i.createTexture(),usedTimes:0},a.memory.textures++,F=!0),W[V].usedTimes++;let tt=W[T.__cacheKey];tt!==void 0&&(W[T.__cacheKey].usedTimes--,tt.usedTimes===0&&S(M)),T.__cacheKey=V,T.__webglTexture=W[V].texture}return F}function Pt(T,M,F){return Math.floor(Math.floor(T/F)/M)}function kt(T,M,F,k){let V=T.updateRanges;if(V.length===0)e.texSubImage2D(i.TEXTURE_2D,0,0,0,M.width,M.height,F,k,M.data);else{V.sort((it,ct)=>it.start-ct.start);let tt=0;for(let it=1;it<V.length;it++){let ct=V[tt],St=V[it],ft=ct.start+ct.count,et=Pt(St.start,M.width,4),_t=Pt(ct.start,M.width,4);St.start<=ft+1&&et===_t&&Pt(St.start+St.count-1,M.width,4)===et?ct.count=Math.max(ct.count,St.start+St.count-ct.start):(++tt,V[tt]=St)}V.length=tt+1;let ot=i.getParameter(i.UNPACK_ROW_LENGTH),ht=i.getParameter(i.UNPACK_SKIP_PIXELS),dt=i.getParameter(i.UNPACK_SKIP_ROWS);i.pixelStorei(i.UNPACK_ROW_LENGTH,M.width);for(let it=0,ct=V.length;it<ct;it++){let St=V[it],ft=Math.floor(St.start/4),et=Math.ceil(St.count/4),_t=ft%M.width,z=Math.floor(ft/M.width),rt=et,lt=1;i.pixelStorei(i.UNPACK_SKIP_PIXELS,_t),i.pixelStorei(i.UNPACK_SKIP_ROWS,z),e.texSubImage2D(i.TEXTURE_2D,0,_t,z,rt,lt,F,k,M.data)}T.clearUpdateRanges(),i.pixelStorei(i.UNPACK_ROW_LENGTH,ot),i.pixelStorei(i.UNPACK_SKIP_PIXELS,ht),i.pixelStorei(i.UNPACK_SKIP_ROWS,dt)}}function J(T,M,F){let k=i.TEXTURE_2D;(M.isDataArrayTexture||M.isCompressedArrayTexture)&&(k=i.TEXTURE_2D_ARRAY),M.isData3DTexture&&(k=i.TEXTURE_3D);let W=Rt(T,M),V=M.source;e.bindTexture(k,T.__webglTexture,i.TEXTURE0+F);let tt=n.get(V);if(V.version!==tt.__version||W===!0){e.activeTexture(i.TEXTURE0+F);let ot=ie.getPrimaries(ie.workingColorSpace),ht=M.colorSpace===Vn?null:ie.getPrimaries(M.colorSpace),dt=M.colorSpace===Vn||ot===ht?i.NONE:i.BROWSER_DEFAULT_WEBGL;i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,M.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,M.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,M.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,dt);let it=x(M.image,!1,s.maxTextureSize);it=Ae(M,it);let ct=r.convert(M.format,M.colorSpace),St=r.convert(M.type),ft=_(M.internalFormat,ct,St,M.colorSpace,M.isVideoTexture);pt(k,M);let et,_t=M.mipmaps,z=M.isVideoTexture!==!0,rt=tt.__version===void 0||W===!0,lt=V.dataReady,yt=y(M,it);if(M.isDepthTexture)ft=v(M.format===qs,M.type),rt&&(z?e.texStorage2D(i.TEXTURE_2D,1,ft,it.width,it.height):e.texImage2D(i.TEXTURE_2D,0,ft,it.width,it.height,0,ct,St,null));else if(M.isDataTexture)if(_t.length>0){z&&rt&&e.texStorage2D(i.TEXTURE_2D,yt,ft,_t[0].width,_t[0].height);for(let at=0,K=_t.length;at<K;at++)et=_t[at],z?lt&&e.texSubImage2D(i.TEXTURE_2D,at,0,0,et.width,et.height,ct,St,et.data):e.texImage2D(i.TEXTURE_2D,at,ft,et.width,et.height,0,ct,St,et.data);M.generateMipmaps=!1}else z?(rt&&e.texStorage2D(i.TEXTURE_2D,yt,ft,it.width,it.height),lt&&kt(M,it,ct,St)):e.texImage2D(i.TEXTURE_2D,0,ft,it.width,it.height,0,ct,St,it.data);else if(M.isCompressedTexture)if(M.isCompressedArrayTexture){z&&rt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,yt,ft,_t[0].width,_t[0].height,it.depth);for(let at=0,K=_t.length;at<K;at++)if(et=_t[at],M.format!==Be)if(ct!==null)if(z){if(lt)if(M.layerUpdates.size>0){let Mt=cc(et.width,et.height,M.format,M.type);for(let Lt of M.layerUpdates){let zt=et.data.subarray(Lt*Mt/et.data.BYTES_PER_ELEMENT,(Lt+1)*Mt/et.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,at,0,0,Lt,et.width,et.height,1,ct,zt)}M.clearLayerUpdates()}else e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,at,0,0,0,et.width,et.height,it.depth,ct,et.data)}else e.compressedTexImage3D(i.TEXTURE_2D_ARRAY,at,ft,et.width,et.height,it.depth,0,et.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else z?lt&&e.texSubImage3D(i.TEXTURE_2D_ARRAY,at,0,0,0,et.width,et.height,it.depth,ct,St,et.data):e.texImage3D(i.TEXTURE_2D_ARRAY,at,ft,et.width,et.height,it.depth,0,ct,St,et.data)}else{z&&rt&&e.texStorage2D(i.TEXTURE_2D,yt,ft,_t[0].width,_t[0].height);for(let at=0,K=_t.length;at<K;at++)et=_t[at],M.format!==Be?ct!==null?z?lt&&e.compressedTexSubImage2D(i.TEXTURE_2D,at,0,0,et.width,et.height,ct,et.data):e.compressedTexImage2D(i.TEXTURE_2D,at,ft,et.width,et.height,0,et.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):z?lt&&e.texSubImage2D(i.TEXTURE_2D,at,0,0,et.width,et.height,ct,St,et.data):e.texImage2D(i.TEXTURE_2D,at,ft,et.width,et.height,0,ct,St,et.data)}else if(M.isDataArrayTexture)if(z){if(rt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,yt,ft,it.width,it.height,it.depth),lt)if(M.layerUpdates.size>0){let at=cc(it.width,it.height,M.format,M.type);for(let K of M.layerUpdates){let Mt=it.data.subarray(K*at/it.data.BYTES_PER_ELEMENT,(K+1)*at/it.data.BYTES_PER_ELEMENT);e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,K,it.width,it.height,1,ct,St,Mt)}M.clearLayerUpdates()}else e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,it.width,it.height,it.depth,ct,St,it.data)}else e.texImage3D(i.TEXTURE_2D_ARRAY,0,ft,it.width,it.height,it.depth,0,ct,St,it.data);else if(M.isData3DTexture)z?(rt&&e.texStorage3D(i.TEXTURE_3D,yt,ft,it.width,it.height,it.depth),lt&&e.texSubImage3D(i.TEXTURE_3D,0,0,0,0,it.width,it.height,it.depth,ct,St,it.data)):e.texImage3D(i.TEXTURE_3D,0,ft,it.width,it.height,it.depth,0,ct,St,it.data);else if(M.isFramebufferTexture){if(rt)if(z)e.texStorage2D(i.TEXTURE_2D,yt,ft,it.width,it.height);else{let at=it.width,K=it.height;for(let Mt=0;Mt<yt;Mt++)e.texImage2D(i.TEXTURE_2D,Mt,ft,at,K,0,ct,St,null),at>>=1,K>>=1}}else if(_t.length>0){if(z&&rt){let at=H(_t[0]);e.texStorage2D(i.TEXTURE_2D,yt,ft,at.width,at.height)}for(let at=0,K=_t.length;at<K;at++)et=_t[at],z?lt&&e.texSubImage2D(i.TEXTURE_2D,at,0,0,ct,St,et):e.texImage2D(i.TEXTURE_2D,at,ft,ct,St,et);M.generateMipmaps=!1}else if(z){if(rt){let at=H(it);e.texStorage2D(i.TEXTURE_2D,yt,ft,at.width,at.height)}lt&&e.texSubImage2D(i.TEXTURE_2D,0,0,0,ct,St,it)}else e.texImage2D(i.TEXTURE_2D,0,ft,ct,St,it);m(M)&&p(k),tt.__version=V.version,M.onUpdate&&M.onUpdate(M)}T.__version=M.version}function nt(T,M,F){if(M.image.length!==6)return;let k=Rt(T,M),W=M.source;e.bindTexture(i.TEXTURE_CUBE_MAP,T.__webglTexture,i.TEXTURE0+F);let V=n.get(W);if(W.version!==V.__version||k===!0){e.activeTexture(i.TEXTURE0+F);let tt=ie.getPrimaries(ie.workingColorSpace),ot=M.colorSpace===Vn?null:ie.getPrimaries(M.colorSpace),ht=M.colorSpace===Vn||tt===ot?i.NONE:i.BROWSER_DEFAULT_WEBGL;i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,M.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,M.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,M.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,ht);let dt=M.isCompressedTexture||M.image[0].isCompressedTexture,it=M.image[0]&&M.image[0].isDataTexture,ct=[];for(let K=0;K<6;K++)!dt&&!it?ct[K]=x(M.image[K],!0,s.maxCubemapSize):ct[K]=it?M.image[K].image:M.image[K],ct[K]=Ae(M,ct[K]);let St=ct[0],ft=r.convert(M.format,M.colorSpace),et=r.convert(M.type),_t=_(M.internalFormat,ft,et,M.colorSpace),z=M.isVideoTexture!==!0,rt=V.__version===void 0||k===!0,lt=W.dataReady,yt=y(M,St);pt(i.TEXTURE_CUBE_MAP,M);let at;if(dt){z&&rt&&e.texStorage2D(i.TEXTURE_CUBE_MAP,yt,_t,St.width,St.height);for(let K=0;K<6;K++){at=ct[K].mipmaps;for(let Mt=0;Mt<at.length;Mt++){let Lt=at[Mt];M.format!==Be?ft!==null?z?lt&&e.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,Mt,0,0,Lt.width,Lt.height,ft,Lt.data):e.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,Mt,_t,Lt.width,Lt.height,0,Lt.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):z?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,Mt,0,0,Lt.width,Lt.height,ft,et,Lt.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,Mt,_t,Lt.width,Lt.height,0,ft,et,Lt.data)}}}else{if(at=M.mipmaps,z&&rt){at.length>0&&yt++;let K=H(ct[0]);e.texStorage2D(i.TEXTURE_CUBE_MAP,yt,_t,K.width,K.height)}for(let K=0;K<6;K++)if(it){z?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,0,0,0,ct[K].width,ct[K].height,ft,et,ct[K].data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,0,_t,ct[K].width,ct[K].height,0,ft,et,ct[K].data);for(let Mt=0;Mt<at.length;Mt++){let zt=at[Mt].image[K].image;z?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,Mt+1,0,0,zt.width,zt.height,ft,et,zt.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,Mt+1,_t,zt.width,zt.height,0,ft,et,zt.data)}}else{z?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,0,0,0,ft,et,ct[K]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,0,_t,ft,et,ct[K]);for(let Mt=0;Mt<at.length;Mt++){let Lt=at[Mt];z?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,Mt+1,0,0,ft,et,Lt.image[K]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+K,Mt+1,_t,ft,et,Lt.image[K])}}}m(M)&&p(i.TEXTURE_CUBE_MAP),V.__version=W.version,M.onUpdate&&M.onUpdate(M)}T.__version=M.version}function gt(T,M,F,k,W,V){let tt=r.convert(F.format,F.colorSpace),ot=r.convert(F.type),ht=_(F.internalFormat,tt,ot,F.colorSpace),dt=n.get(M),it=n.get(F);if(it.__renderTarget=M,!dt.__hasExternalTextures){let ct=Math.max(1,M.width>>V),St=Math.max(1,M.height>>V);W===i.TEXTURE_3D||W===i.TEXTURE_2D_ARRAY?e.texImage3D(W,V,ht,ct,St,M.depth,0,tt,ot,null):e.texImage2D(W,V,ht,ct,St,0,tt,ot,null)}e.bindFramebuffer(i.FRAMEBUFFER,T),wt(M)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,k,W,it.__webglTexture,0,ce(M)):(W===i.TEXTURE_2D||W>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&W<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,k,W,it.__webglTexture,V),e.bindFramebuffer(i.FRAMEBUFFER,null)}function Nt(T,M,F){if(i.bindRenderbuffer(i.RENDERBUFFER,T),M.depthBuffer){let k=M.depthTexture,W=k&&k.isDepthTexture?k.type:null,V=v(M.stencilBuffer,W),tt=M.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ot=ce(M);wt(M)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,ot,V,M.width,M.height):F?i.renderbufferStorageMultisample(i.RENDERBUFFER,ot,V,M.width,M.height):i.renderbufferStorage(i.RENDERBUFFER,V,M.width,M.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,tt,i.RENDERBUFFER,T)}else{let k=M.textures;for(let W=0;W<k.length;W++){let V=k[W],tt=r.convert(V.format,V.colorSpace),ot=r.convert(V.type),ht=_(V.internalFormat,tt,ot,V.colorSpace),dt=ce(M);F&&wt(M)===!1?i.renderbufferStorageMultisample(i.RENDERBUFFER,dt,ht,M.width,M.height):wt(M)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,dt,ht,M.width,M.height):i.renderbufferStorage(i.RENDERBUFFER,ht,M.width,M.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function At(T,M){if(M&&M.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(e.bindFramebuffer(i.FRAMEBUFFER,T),!(M.depthTexture&&M.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");let k=n.get(M.depthTexture);k.__renderTarget=M,(!k.__webglTexture||M.depthTexture.image.width!==M.width||M.depthTexture.image.height!==M.height)&&(M.depthTexture.image.width=M.width,M.depthTexture.image.height=M.height,M.depthTexture.needsUpdate=!0),N(M.depthTexture,0);let W=k.__webglTexture,V=ce(M);if(M.depthTexture.format===Os)wt(M)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,W,0,V):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,W,0);else if(M.depthTexture.format===qs)wt(M)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,W,0,V):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,W,0);else throw new Error("Unknown depthTexture format")}function qt(T){let M=n.get(T),F=T.isWebGLCubeRenderTarget===!0;if(M.__boundDepthTexture!==T.depthTexture){let k=T.depthTexture;if(M.__depthDisposeCallback&&M.__depthDisposeCallback(),k){let W=()=>{delete M.__boundDepthTexture,delete M.__depthDisposeCallback,k.removeEventListener("dispose",W)};k.addEventListener("dispose",W),M.__depthDisposeCallback=W}M.__boundDepthTexture=k}if(T.depthTexture&&!M.__autoAllocateDepthBuffer){if(F)throw new Error("target.depthTexture not supported in Cube render targets");let k=T.texture.mipmaps;k&&k.length>0?At(M.__webglFramebuffer[0],T):At(M.__webglFramebuffer,T)}else if(F){M.__webglDepthbuffer=[];for(let k=0;k<6;k++)if(e.bindFramebuffer(i.FRAMEBUFFER,M.__webglFramebuffer[k]),M.__webglDepthbuffer[k]===void 0)M.__webglDepthbuffer[k]=i.createRenderbuffer(),Nt(M.__webglDepthbuffer[k],T,!1);else{let W=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,V=M.__webglDepthbuffer[k];i.bindRenderbuffer(i.RENDERBUFFER,V),i.framebufferRenderbuffer(i.FRAMEBUFFER,W,i.RENDERBUFFER,V)}}else{let k=T.texture.mipmaps;if(k&&k.length>0?e.bindFramebuffer(i.FRAMEBUFFER,M.__webglFramebuffer[0]):e.bindFramebuffer(i.FRAMEBUFFER,M.__webglFramebuffer),M.__webglDepthbuffer===void 0)M.__webglDepthbuffer=i.createRenderbuffer(),Nt(M.__webglDepthbuffer,T,!1);else{let W=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,V=M.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,V),i.framebufferRenderbuffer(i.FRAMEBUFFER,W,i.RENDERBUFFER,V)}}e.bindFramebuffer(i.FRAMEBUFFER,null)}function _e(T,M,F){let k=n.get(T);M!==void 0&&gt(k.__webglFramebuffer,T,T.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),F!==void 0&&qt(T)}function U(T){let M=T.texture,F=n.get(T),k=n.get(M);T.addEventListener("dispose",A);let W=T.textures,V=T.isWebGLCubeRenderTarget===!0,tt=W.length>1;if(tt||(k.__webglTexture===void 0&&(k.__webglTexture=i.createTexture()),k.__version=M.version,a.memory.textures++),V){F.__webglFramebuffer=[];for(let ot=0;ot<6;ot++)if(M.mipmaps&&M.mipmaps.length>0){F.__webglFramebuffer[ot]=[];for(let ht=0;ht<M.mipmaps.length;ht++)F.__webglFramebuffer[ot][ht]=i.createFramebuffer()}else F.__webglFramebuffer[ot]=i.createFramebuffer()}else{if(M.mipmaps&&M.mipmaps.length>0){F.__webglFramebuffer=[];for(let ot=0;ot<M.mipmaps.length;ot++)F.__webglFramebuffer[ot]=i.createFramebuffer()}else F.__webglFramebuffer=i.createFramebuffer();if(tt)for(let ot=0,ht=W.length;ot<ht;ot++){let dt=n.get(W[ot]);dt.__webglTexture===void 0&&(dt.__webglTexture=i.createTexture(),a.memory.textures++)}if(T.samples>0&&wt(T)===!1){F.__webglMultisampledFramebuffer=i.createFramebuffer(),F.__webglColorRenderbuffer=[],e.bindFramebuffer(i.FRAMEBUFFER,F.__webglMultisampledFramebuffer);for(let ot=0;ot<W.length;ot++){let ht=W[ot];F.__webglColorRenderbuffer[ot]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,F.__webglColorRenderbuffer[ot]);let dt=r.convert(ht.format,ht.colorSpace),it=r.convert(ht.type),ct=_(ht.internalFormat,dt,it,ht.colorSpace,T.isXRRenderTarget===!0),St=ce(T);i.renderbufferStorageMultisample(i.RENDERBUFFER,St,ct,T.width,T.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ot,i.RENDERBUFFER,F.__webglColorRenderbuffer[ot])}i.bindRenderbuffer(i.RENDERBUFFER,null),T.depthBuffer&&(F.__webglDepthRenderbuffer=i.createRenderbuffer(),Nt(F.__webglDepthRenderbuffer,T,!0)),e.bindFramebuffer(i.FRAMEBUFFER,null)}}if(V){e.bindTexture(i.TEXTURE_CUBE_MAP,k.__webglTexture),pt(i.TEXTURE_CUBE_MAP,M);for(let ot=0;ot<6;ot++)if(M.mipmaps&&M.mipmaps.length>0)for(let ht=0;ht<M.mipmaps.length;ht++)gt(F.__webglFramebuffer[ot][ht],T,M,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+ot,ht);else gt(F.__webglFramebuffer[ot],T,M,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+ot,0);m(M)&&p(i.TEXTURE_CUBE_MAP),e.unbindTexture()}else if(tt){for(let ot=0,ht=W.length;ot<ht;ot++){let dt=W[ot],it=n.get(dt),ct=i.TEXTURE_2D;(T.isWebGL3DRenderTarget||T.isWebGLArrayRenderTarget)&&(ct=T.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(ct,it.__webglTexture),pt(ct,dt),gt(F.__webglFramebuffer,T,dt,i.COLOR_ATTACHMENT0+ot,ct,0),m(dt)&&p(ct)}e.unbindTexture()}else{let ot=i.TEXTURE_2D;if((T.isWebGL3DRenderTarget||T.isWebGLArrayRenderTarget)&&(ot=T.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(ot,k.__webglTexture),pt(ot,M),M.mipmaps&&M.mipmaps.length>0)for(let ht=0;ht<M.mipmaps.length;ht++)gt(F.__webglFramebuffer[ht],T,M,i.COLOR_ATTACHMENT0,ot,ht);else gt(F.__webglFramebuffer,T,M,i.COLOR_ATTACHMENT0,ot,0);m(M)&&p(ot),e.unbindTexture()}T.depthBuffer&&qt(T)}function ge(T){let M=T.textures;for(let F=0,k=M.length;F<k;F++){let W=M[F];if(m(W)){let V=w(T),tt=n.get(W).__webglTexture;e.bindTexture(V,tt),p(V),e.unbindTexture()}}}let Vt=[],Dt=[];function Et(T){if(T.samples>0){if(wt(T)===!1){let M=T.textures,F=T.width,k=T.height,W=i.COLOR_BUFFER_BIT,V=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,tt=n.get(T),ot=M.length>1;if(ot)for(let dt=0;dt<M.length;dt++)e.bindFramebuffer(i.FRAMEBUFFER,tt.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+dt,i.RENDERBUFFER,null),e.bindFramebuffer(i.FRAMEBUFFER,tt.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+dt,i.TEXTURE_2D,null,0);e.bindFramebuffer(i.READ_FRAMEBUFFER,tt.__webglMultisampledFramebuffer);let ht=T.texture.mipmaps;ht&&ht.length>0?e.bindFramebuffer(i.DRAW_FRAMEBUFFER,tt.__webglFramebuffer[0]):e.bindFramebuffer(i.DRAW_FRAMEBUFFER,tt.__webglFramebuffer);for(let dt=0;dt<M.length;dt++){if(T.resolveDepthBuffer&&(T.depthBuffer&&(W|=i.DEPTH_BUFFER_BIT),T.stencilBuffer&&T.resolveStencilBuffer&&(W|=i.STENCIL_BUFFER_BIT)),ot){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,tt.__webglColorRenderbuffer[dt]);let it=n.get(M[dt]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,it,0)}i.blitFramebuffer(0,0,F,k,0,0,F,k,W,i.NEAREST),c===!0&&(Vt.length=0,Dt.length=0,Vt.push(i.COLOR_ATTACHMENT0+dt),T.depthBuffer&&T.resolveDepthBuffer===!1&&(Vt.push(V),Dt.push(V),i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,Dt)),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,Vt))}if(e.bindFramebuffer(i.READ_FRAMEBUFFER,null),e.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),ot)for(let dt=0;dt<M.length;dt++){e.bindFramebuffer(i.FRAMEBUFFER,tt.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+dt,i.RENDERBUFFER,tt.__webglColorRenderbuffer[dt]);let it=n.get(M[dt]).__webglTexture;e.bindFramebuffer(i.FRAMEBUFFER,tt.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+dt,i.TEXTURE_2D,it,0)}e.bindFramebuffer(i.DRAW_FRAMEBUFFER,tt.__webglMultisampledFramebuffer)}else if(T.depthBuffer&&T.resolveDepthBuffer===!1&&c){let M=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[M])}}}function ce(T){return Math.min(s.maxSamples,T.samples)}function wt(T){let M=n.get(T);return T.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&M.__useRenderToTexture!==!1}function Gt(T){let M=a.render.frame;h.get(T)!==M&&(h.set(T,M),T.update())}function Ae(T,M){let F=T.colorSpace,k=T.format,W=T.type;return T.isCompressedTexture===!0||T.isVideoTexture===!0||F!==mi&&F!==Vn&&(ie.getTransfer(F)===oe?(k!==Be||W!==En)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",F)),M}function H(T){return typeof HTMLImageElement<"u"&&T instanceof HTMLImageElement?(l.width=T.naturalWidth||T.width,l.height=T.naturalHeight||T.height):typeof VideoFrame<"u"&&T instanceof VideoFrame?(l.width=T.displayWidth,l.height=T.displayHeight):(l.width=T.width,l.height=T.height),l}this.allocateTextureUnit=D,this.resetTextureUnits=L,this.setTexture2D=N,this.setTexture2DArray=O,this.setTexture3D=X,this.setTextureCube=B,this.rebindTextures=_e,this.setupRenderTarget=U,this.updateRenderTargetMipmap=ge,this.updateMultisampleRenderTarget=Et,this.setupDepthRenderbuffer=qt,this.setupFrameBufferTexture=gt,this.useMultisampledRTT=wt}function Zg(i,t){function e(n,s=Vn){let r,a=ie.getTransfer(s);if(n===En)return i.UNSIGNED_BYTE;if(n===to)return i.UNSIGNED_SHORT_4_4_4_4;if(n===eo)return i.UNSIGNED_SHORT_5_5_5_1;if(n===jl)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===tc)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===Jl)return i.BYTE;if(n===Ql)return i.SHORT;if(n===Ws)return i.UNSIGNED_SHORT;if(n===ja)return i.INT;if(n===pn)return i.UNSIGNED_INT;if(n===tn)return i.FLOAT;if(n===Hi)return i.HALF_FLOAT;if(n===ec)return i.ALPHA;if(n===nc)return i.RGB;if(n===Be)return i.RGBA;if(n===Os)return i.DEPTH_COMPONENT;if(n===qs)return i.DEPTH_STENCIL;if(n===Ys)return i.RED;if(n===no)return i.RED_INTEGER;if(n===ic)return i.RG;if(n===io)return i.RG_INTEGER;if(n===so)return i.RGBA_INTEGER;if(n===Pr||n===Ir||n===Nr||n===Lr)if(a===oe)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===Pr)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===Ir)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===Nr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Lr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===Pr)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===Ir)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===Nr)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Lr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===ro||n===ao||n===oo||n===lo)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===ro)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===ao)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===oo)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===lo)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===co||n===ho||n===uo)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(n===co||n===ho)return a===oe?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===uo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(n===fo||n===po||n===mo||n===go||n===vo||n===xo||n===_o||n===yo||n===Mo||n===So||n===bo||n===wo||n===To||n===Eo)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(n===fo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===po)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===mo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===go)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===vo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===xo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===_o)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===yo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===Mo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===So)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===bo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===wo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===To)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Eo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Ao||n===Co||n===Ro)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(n===Ao)return a===oe?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===Co)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Ro)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===Po||n===Io||n===No||n===Lo)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(n===Po)return r.COMPRESSED_RED_RGTC1_EXT;if(n===Io)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===No)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===Lo)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===Xs?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:e}}var $g=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Kg=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,Sc=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let n=new wr(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=n}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,n=new Re({vertexShader:$g,fragmentShader:Kg,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new le(new Fi(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},bc=class extends gi{constructor(t,e){super();let n=this,s=null,r=1,a=null,o="local-floor",c=1,l=null,h=null,u=null,d=null,f=null,g=null,x=typeof XRWebGLBinding<"u",m=new Sc,p={},w=e.getContextAttributes(),_=null,v=null,y=[],E=[],A=new Yt,P=null,S=new ke;S.viewport=new re;let b=new ke;b.viewport=new re;let R=[S,b],L=new Ha,D=null,I=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(J){let nt=y[J];return nt===void 0&&(nt=new Hs,y[J]=nt),nt.getTargetRaySpace()},this.getControllerGrip=function(J){let nt=y[J];return nt===void 0&&(nt=new Hs,y[J]=nt),nt.getGripSpace()},this.getHand=function(J){let nt=y[J];return nt===void 0&&(nt=new Hs,y[J]=nt),nt.getHandSpace()};function N(J){let nt=E.indexOf(J.inputSource);if(nt===-1)return;let gt=y[nt];gt!==void 0&&(gt.update(J.inputSource,J.frame,l||a),gt.dispatchEvent({type:J.type,data:J.inputSource}))}function O(){s.removeEventListener("select",N),s.removeEventListener("selectstart",N),s.removeEventListener("selectend",N),s.removeEventListener("squeeze",N),s.removeEventListener("squeezestart",N),s.removeEventListener("squeezeend",N),s.removeEventListener("end",O),s.removeEventListener("inputsourceschange",X);for(let J=0;J<y.length;J++){let nt=E[J];nt!==null&&(E[J]=null,y[J].disconnect(nt))}D=null,I=null,m.reset();for(let J in p)delete p[J];t.setRenderTarget(_),f=null,d=null,u=null,s=null,v=null,kt.stop(),n.isPresenting=!1,t.setPixelRatio(P),t.setSize(A.width,A.height,!1),n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(J){r=J,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(J){o=J,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return l||a},this.setReferenceSpace=function(J){l=J},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return u===null&&x&&(u=new XRWebGLBinding(s,e)),u},this.getFrame=function(){return g},this.getSession=function(){return s},this.setSession=async function(J){if(s=J,s!==null){if(_=t.getRenderTarget(),s.addEventListener("select",N),s.addEventListener("selectstart",N),s.addEventListener("selectend",N),s.addEventListener("squeeze",N),s.addEventListener("squeezestart",N),s.addEventListener("squeezeend",N),s.addEventListener("end",O),s.addEventListener("inputsourceschange",X),w.xrCompatible!==!0&&await e.makeXRCompatible(),P=t.getPixelRatio(),t.getSize(A),x&&"createProjectionLayer"in XRWebGLBinding.prototype){let gt=null,Nt=null,At=null;w.depth&&(At=w.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,gt=w.stencil?qs:Os,Nt=w.stencil?Xs:pn);let qt={colorFormat:e.RGBA8,depthFormat:At,scaleFactor:r};u=this.getBinding(),d=u.createProjectionLayer(qt),s.updateRenderState({layers:[d]}),t.setPixelRatio(1),t.setSize(d.textureWidth,d.textureHeight,!1),v=new Ze(d.textureWidth,d.textureHeight,{format:Be,type:En,depthTexture:new $n(d.textureWidth,d.textureHeight,Nt,void 0,void 0,void 0,void 0,void 0,void 0,gt),stencilBuffer:w.stencil,colorSpace:t.outputColorSpace,samples:w.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1})}else{let gt={antialias:w.antialias,alpha:!0,depth:w.depth,stencil:w.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(s,e,gt),s.updateRenderState({baseLayer:f}),t.setPixelRatio(1),t.setSize(f.framebufferWidth,f.framebufferHeight,!1),v=new Ze(f.framebufferWidth,f.framebufferHeight,{format:Be,type:En,colorSpace:t.outputColorSpace,stencilBuffer:w.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1})}v.isXRRenderTarget=!0,this.setFoveation(c),l=null,a=await s.requestReferenceSpace(o),kt.setContext(s),kt.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function X(J){for(let nt=0;nt<J.removed.length;nt++){let gt=J.removed[nt],Nt=E.indexOf(gt);Nt>=0&&(E[Nt]=null,y[Nt].disconnect(gt))}for(let nt=0;nt<J.added.length;nt++){let gt=J.added[nt],Nt=E.indexOf(gt);if(Nt===-1){for(let qt=0;qt<y.length;qt++)if(qt>=E.length){E.push(gt),Nt=qt;break}else if(E[qt]===null){E[qt]=gt,Nt=qt;break}if(Nt===-1)break}let At=y[Nt];At&&At.connect(gt)}}let B=new G,Q=new G;function j(J,nt,gt){B.setFromMatrixPosition(nt.matrixWorld),Q.setFromMatrixPosition(gt.matrixWorld);let Nt=B.distanceTo(Q),At=nt.projectionMatrix.elements,qt=gt.projectionMatrix.elements,_e=At[14]/(At[10]-1),U=At[14]/(At[10]+1),ge=(At[9]+1)/At[5],Vt=(At[9]-1)/At[5],Dt=(At[8]-1)/At[0],Et=(qt[8]+1)/qt[0],ce=_e*Dt,wt=_e*Et,Gt=Nt/(-Dt+Et),Ae=Gt*-Dt;if(nt.matrixWorld.decompose(J.position,J.quaternion,J.scale),J.translateX(Ae),J.translateZ(Gt),J.matrixWorld.compose(J.position,J.quaternion,J.scale),J.matrixWorldInverse.copy(J.matrixWorld).invert(),At[10]===-1)J.projectionMatrix.copy(nt.projectionMatrix),J.projectionMatrixInverse.copy(nt.projectionMatrixInverse);else{let H=_e+Gt,T=U+Gt,M=ce-Ae,F=wt+(Nt-Ae),k=ge*U/T*H,W=Vt*U/T*H;J.projectionMatrix.makePerspective(M,F,k,W,H,T),J.projectionMatrixInverse.copy(J.projectionMatrix).invert()}}function st(J,nt){nt===null?J.matrixWorld.copy(J.matrix):J.matrixWorld.multiplyMatrices(nt.matrixWorld,J.matrix),J.matrixWorldInverse.copy(J.matrixWorld).invert()}this.updateCamera=function(J){if(s===null)return;let nt=J.near,gt=J.far;m.texture!==null&&(m.depthNear>0&&(nt=m.depthNear),m.depthFar>0&&(gt=m.depthFar)),L.near=b.near=S.near=nt,L.far=b.far=S.far=gt,(D!==L.near||I!==L.far)&&(s.updateRenderState({depthNear:L.near,depthFar:L.far}),D=L.near,I=L.far),L.layers.mask=J.layers.mask|6,S.layers.mask=L.layers.mask&3,b.layers.mask=L.layers.mask&5;let Nt=J.parent,At=L.cameras;st(L,Nt);for(let qt=0;qt<At.length;qt++)st(At[qt],Nt);At.length===2?j(L,S,b):L.projectionMatrix.copy(S.projectionMatrix),pt(J,L,Nt)};function pt(J,nt,gt){gt===null?J.matrix.copy(nt.matrixWorld):(J.matrix.copy(gt.matrixWorld),J.matrix.invert(),J.matrix.multiply(nt.matrixWorld)),J.matrix.decompose(J.position,J.quaternion,J.scale),J.updateMatrixWorld(!0),J.projectionMatrix.copy(nt.projectionMatrix),J.projectionMatrixInverse.copy(nt.projectionMatrixInverse),J.isPerspectiveCamera&&(J.fov=ba*2*Math.atan(1/J.projectionMatrix.elements[5]),J.zoom=1)}this.getCamera=function(){return L},this.getFoveation=function(){if(!(d===null&&f===null))return c},this.setFoveation=function(J){c=J,d!==null&&(d.fixedFoveation=J),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=J)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(L)},this.getCameraTexture=function(J){return p[J]};let Rt=null;function Pt(J,nt){if(h=nt.getViewerPose(l||a),g=nt,h!==null){let gt=h.views;f!==null&&(t.setRenderTargetFramebuffer(v,f.framebuffer),t.setRenderTarget(v));let Nt=!1;gt.length!==L.cameras.length&&(L.cameras.length=0,Nt=!0);for(let U=0;U<gt.length;U++){let ge=gt[U],Vt=null;if(f!==null)Vt=f.getViewport(ge);else{let Et=u.getViewSubImage(d,ge);Vt=Et.viewport,U===0&&(t.setRenderTargetTextures(v,Et.colorTexture,Et.depthStencilTexture),t.setRenderTarget(v))}let Dt=R[U];Dt===void 0&&(Dt=new ke,Dt.layers.enable(U),Dt.viewport=new re,R[U]=Dt),Dt.matrix.fromArray(ge.transform.matrix),Dt.matrix.decompose(Dt.position,Dt.quaternion,Dt.scale),Dt.projectionMatrix.fromArray(ge.projectionMatrix),Dt.projectionMatrixInverse.copy(Dt.projectionMatrix).invert(),Dt.viewport.set(Vt.x,Vt.y,Vt.width,Vt.height),U===0&&(L.matrix.copy(Dt.matrix),L.matrix.decompose(L.position,L.quaternion,L.scale)),Nt===!0&&L.cameras.push(Dt)}let At=s.enabledFeatures;if(At&&At.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&x){u=n.getBinding();let U=u.getDepthInformation(gt[0]);U&&U.isValid&&U.texture&&m.init(U,s.renderState)}if(At&&At.includes("camera-access")&&x){t.state.unbindTexture(),u=n.getBinding();for(let U=0;U<gt.length;U++){let ge=gt[U].camera;if(ge){let Vt=p[ge];Vt||(Vt=new wr,p[ge]=Vt);let Dt=u.getCameraImage(ge);Vt.sourceTexture=Dt}}}}for(let gt=0;gt<y.length;gt++){let Nt=E[gt],At=y[gt];Nt!==null&&At!==void 0&&At.update(Nt,nt,l||a)}Rt&&Rt(J,nt),nt.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:nt}),g=null}let kt=new Tu;kt.setAnimationLoop(Pt),this.setAnimationLoop=function(J){Rt=J},this.dispose=function(){}}},ps=new dn,Jg=new Wt;function Qg(i,t){function e(m,p){m.matrixAutoUpdate===!0&&m.updateMatrix(),p.value.copy(m.matrix)}function n(m,p){p.color.getRGB(m.fogColor.value,rc(i)),p.isFog?(m.fogNear.value=p.near,m.fogFar.value=p.far):p.isFogExp2&&(m.fogDensity.value=p.density)}function s(m,p,w,_,v){p.isMeshBasicMaterial||p.isMeshLambertMaterial?r(m,p):p.isMeshToonMaterial?(r(m,p),u(m,p)):p.isMeshPhongMaterial?(r(m,p),h(m,p)):p.isMeshStandardMaterial?(r(m,p),d(m,p),p.isMeshPhysicalMaterial&&f(m,p,v)):p.isMeshMatcapMaterial?(r(m,p),g(m,p)):p.isMeshDepthMaterial?r(m,p):p.isMeshDistanceMaterial?(r(m,p),x(m,p)):p.isMeshNormalMaterial?r(m,p):p.isLineBasicMaterial?(a(m,p),p.isLineDashedMaterial&&o(m,p)):p.isPointsMaterial?c(m,p,w,_):p.isSpriteMaterial?l(m,p):p.isShadowMaterial?(m.color.value.copy(p.color),m.opacity.value=p.opacity):p.isShaderMaterial&&(p.uniformsNeedUpdate=!1)}function r(m,p){m.opacity.value=p.opacity,p.color&&m.diffuse.value.copy(p.color),p.emissive&&m.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity),p.map&&(m.map.value=p.map,e(p.map,m.mapTransform)),p.alphaMap&&(m.alphaMap.value=p.alphaMap,e(p.alphaMap,m.alphaMapTransform)),p.bumpMap&&(m.bumpMap.value=p.bumpMap,e(p.bumpMap,m.bumpMapTransform),m.bumpScale.value=p.bumpScale,p.side===He&&(m.bumpScale.value*=-1)),p.normalMap&&(m.normalMap.value=p.normalMap,e(p.normalMap,m.normalMapTransform),m.normalScale.value.copy(p.normalScale),p.side===He&&m.normalScale.value.negate()),p.displacementMap&&(m.displacementMap.value=p.displacementMap,e(p.displacementMap,m.displacementMapTransform),m.displacementScale.value=p.displacementScale,m.displacementBias.value=p.displacementBias),p.emissiveMap&&(m.emissiveMap.value=p.emissiveMap,e(p.emissiveMap,m.emissiveMapTransform)),p.specularMap&&(m.specularMap.value=p.specularMap,e(p.specularMap,m.specularMapTransform)),p.alphaTest>0&&(m.alphaTest.value=p.alphaTest);let w=t.get(p),_=w.envMap,v=w.envMapRotation;_&&(m.envMap.value=_,ps.copy(v),ps.x*=-1,ps.y*=-1,ps.z*=-1,_.isCubeTexture&&_.isRenderTargetTexture===!1&&(ps.y*=-1,ps.z*=-1),m.envMapRotation.value.setFromMatrix4(Jg.makeRotationFromEuler(ps)),m.flipEnvMap.value=_.isCubeTexture&&_.isRenderTargetTexture===!1?-1:1,m.reflectivity.value=p.reflectivity,m.ior.value=p.ior,m.refractionRatio.value=p.refractionRatio),p.lightMap&&(m.lightMap.value=p.lightMap,m.lightMapIntensity.value=p.lightMapIntensity,e(p.lightMap,m.lightMapTransform)),p.aoMap&&(m.aoMap.value=p.aoMap,m.aoMapIntensity.value=p.aoMapIntensity,e(p.aoMap,m.aoMapTransform))}function a(m,p){m.diffuse.value.copy(p.color),m.opacity.value=p.opacity,p.map&&(m.map.value=p.map,e(p.map,m.mapTransform))}function o(m,p){m.dashSize.value=p.dashSize,m.totalSize.value=p.dashSize+p.gapSize,m.scale.value=p.scale}function c(m,p,w,_){m.diffuse.value.copy(p.color),m.opacity.value=p.opacity,m.size.value=p.size*w,m.scale.value=_*.5,p.map&&(m.map.value=p.map,e(p.map,m.uvTransform)),p.alphaMap&&(m.alphaMap.value=p.alphaMap,e(p.alphaMap,m.alphaMapTransform)),p.alphaTest>0&&(m.alphaTest.value=p.alphaTest)}function l(m,p){m.diffuse.value.copy(p.color),m.opacity.value=p.opacity,m.rotation.value=p.rotation,p.map&&(m.map.value=p.map,e(p.map,m.mapTransform)),p.alphaMap&&(m.alphaMap.value=p.alphaMap,e(p.alphaMap,m.alphaMapTransform)),p.alphaTest>0&&(m.alphaTest.value=p.alphaTest)}function h(m,p){m.specular.value.copy(p.specular),m.shininess.value=Math.max(p.shininess,1e-4)}function u(m,p){p.gradientMap&&(m.gradientMap.value=p.gradientMap)}function d(m,p){m.metalness.value=p.metalness,p.metalnessMap&&(m.metalnessMap.value=p.metalnessMap,e(p.metalnessMap,m.metalnessMapTransform)),m.roughness.value=p.roughness,p.roughnessMap&&(m.roughnessMap.value=p.roughnessMap,e(p.roughnessMap,m.roughnessMapTransform)),p.envMap&&(m.envMapIntensity.value=p.envMapIntensity)}function f(m,p,w){m.ior.value=p.ior,p.sheen>0&&(m.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen),m.sheenRoughness.value=p.sheenRoughness,p.sheenColorMap&&(m.sheenColorMap.value=p.sheenColorMap,e(p.sheenColorMap,m.sheenColorMapTransform)),p.sheenRoughnessMap&&(m.sheenRoughnessMap.value=p.sheenRoughnessMap,e(p.sheenRoughnessMap,m.sheenRoughnessMapTransform))),p.clearcoat>0&&(m.clearcoat.value=p.clearcoat,m.clearcoatRoughness.value=p.clearcoatRoughness,p.clearcoatMap&&(m.clearcoatMap.value=p.clearcoatMap,e(p.clearcoatMap,m.clearcoatMapTransform)),p.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=p.clearcoatRoughnessMap,e(p.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),p.clearcoatNormalMap&&(m.clearcoatNormalMap.value=p.clearcoatNormalMap,e(p.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(p.clearcoatNormalScale),p.side===He&&m.clearcoatNormalScale.value.negate())),p.dispersion>0&&(m.dispersion.value=p.dispersion),p.iridescence>0&&(m.iridescence.value=p.iridescence,m.iridescenceIOR.value=p.iridescenceIOR,m.iridescenceThicknessMinimum.value=p.iridescenceThicknessRange[0],m.iridescenceThicknessMaximum.value=p.iridescenceThicknessRange[1],p.iridescenceMap&&(m.iridescenceMap.value=p.iridescenceMap,e(p.iridescenceMap,m.iridescenceMapTransform)),p.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=p.iridescenceThicknessMap,e(p.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),p.transmission>0&&(m.transmission.value=p.transmission,m.transmissionSamplerMap.value=w.texture,m.transmissionSamplerSize.value.set(w.width,w.height),p.transmissionMap&&(m.transmissionMap.value=p.transmissionMap,e(p.transmissionMap,m.transmissionMapTransform)),m.thickness.value=p.thickness,p.thicknessMap&&(m.thicknessMap.value=p.thicknessMap,e(p.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=p.attenuationDistance,m.attenuationColor.value.copy(p.attenuationColor)),p.anisotropy>0&&(m.anisotropyVector.value.set(p.anisotropy*Math.cos(p.anisotropyRotation),p.anisotropy*Math.sin(p.anisotropyRotation)),p.anisotropyMap&&(m.anisotropyMap.value=p.anisotropyMap,e(p.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=p.specularIntensity,m.specularColor.value.copy(p.specularColor),p.specularColorMap&&(m.specularColorMap.value=p.specularColorMap,e(p.specularColorMap,m.specularColorMapTransform)),p.specularIntensityMap&&(m.specularIntensityMap.value=p.specularIntensityMap,e(p.specularIntensityMap,m.specularIntensityMapTransform))}function g(m,p){p.matcap&&(m.matcap.value=p.matcap)}function x(m,p){let w=t.get(p).light;m.referencePosition.value.setFromMatrixPosition(w.matrixWorld),m.nearDistance.value=w.shadow.camera.near,m.farDistance.value=w.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function jg(i,t,e,n){let s={},r={},a=[],o=i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS);function c(w,_){let v=_.program;n.uniformBlockBinding(w,v)}function l(w,_){let v=s[w.id];v===void 0&&(g(w),v=h(w),s[w.id]=v,w.addEventListener("dispose",m));let y=_.program;n.updateUBOMapping(w,y);let E=t.render.frame;r[w.id]!==E&&(d(w),r[w.id]=E)}function h(w){let _=u();w.__bindingPointIndex=_;let v=i.createBuffer(),y=w.__size,E=w.usage;return i.bindBuffer(i.UNIFORM_BUFFER,v),i.bufferData(i.UNIFORM_BUFFER,y,E),i.bindBuffer(i.UNIFORM_BUFFER,null),i.bindBufferBase(i.UNIFORM_BUFFER,_,v),v}function u(){for(let w=0;w<o;w++)if(a.indexOf(w)===-1)return a.push(w),w;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function d(w){let _=s[w.id],v=w.uniforms,y=w.__cache;i.bindBuffer(i.UNIFORM_BUFFER,_);for(let E=0,A=v.length;E<A;E++){let P=Array.isArray(v[E])?v[E]:[v[E]];for(let S=0,b=P.length;S<b;S++){let R=P[S];if(f(R,E,S,y)===!0){let L=R.__offset,D=Array.isArray(R.value)?R.value:[R.value],I=0;for(let N=0;N<D.length;N++){let O=D[N],X=x(O);typeof O=="number"||typeof O=="boolean"?(R.__data[0]=O,i.bufferSubData(i.UNIFORM_BUFFER,L+I,R.__data)):O.isMatrix3?(R.__data[0]=O.elements[0],R.__data[1]=O.elements[1],R.__data[2]=O.elements[2],R.__data[3]=0,R.__data[4]=O.elements[3],R.__data[5]=O.elements[4],R.__data[6]=O.elements[5],R.__data[7]=0,R.__data[8]=O.elements[6],R.__data[9]=O.elements[7],R.__data[10]=O.elements[8],R.__data[11]=0):(O.toArray(R.__data,I),I+=X.storage/Float32Array.BYTES_PER_ELEMENT)}i.bufferSubData(i.UNIFORM_BUFFER,L,R.__data)}}}i.bindBuffer(i.UNIFORM_BUFFER,null)}function f(w,_,v,y){let E=w.value,A=_+"_"+v;if(y[A]===void 0)return typeof E=="number"||typeof E=="boolean"?y[A]=E:y[A]=E.clone(),!0;{let P=y[A];if(typeof E=="number"||typeof E=="boolean"){if(P!==E)return y[A]=E,!0}else if(P.equals(E)===!1)return P.copy(E),!0}return!1}function g(w){let _=w.uniforms,v=0,y=16;for(let A=0,P=_.length;A<P;A++){let S=Array.isArray(_[A])?_[A]:[_[A]];for(let b=0,R=S.length;b<R;b++){let L=S[b],D=Array.isArray(L.value)?L.value:[L.value];for(let I=0,N=D.length;I<N;I++){let O=D[I],X=x(O),B=v%y,Q=B%X.boundary,j=B+Q;v+=Q,j!==0&&y-j<X.storage&&(v+=y-j),L.__data=new Float32Array(X.storage/Float32Array.BYTES_PER_ELEMENT),L.__offset=v,v+=X.storage}}}let E=v%y;return E>0&&(v+=y-E),w.__size=v,w.__cache={},this}function x(w){let _={boundary:0,storage:0};return typeof w=="number"||typeof w=="boolean"?(_.boundary=4,_.storage=4):w.isVector2?(_.boundary=8,_.storage=8):w.isVector3||w.isColor?(_.boundary=16,_.storage=12):w.isVector4?(_.boundary=16,_.storage=16):w.isMatrix3?(_.boundary=48,_.storage=48):w.isMatrix4?(_.boundary=64,_.storage=64):w.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",w),_}function m(w){let _=w.target;_.removeEventListener("dispose",m);let v=a.indexOf(_.__bindingPointIndex);a.splice(v,1),i.deleteBuffer(s[_.id]),delete s[_.id],delete r[_.id]}function p(){for(let w in s)i.deleteBuffer(s[w]);a=[],s={},r={}}return{bind:c,update:l,dispose:p}}var Oo=class{constructor(t={}){let{canvas:e=Jh(),context:n=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:c=!0,preserveDrawingBuffer:l=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1}=t;this.isWebGLRenderer=!0;let f;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");f=n.getContextAttributes().alpha}else f=a;let g=new Uint32Array(4),x=new Int32Array(4),m=null,p=null,w=[],_=[];this.domElement=e,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=kn,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let v=this,y=!1;this._outputColorSpace=Ye;let E=0,A=0,P=null,S=-1,b=null,R=new re,L=new re,D=null,I=new ee(0),N=0,O=e.width,X=e.height,B=1,Q=null,j=null,st=new re(0,0,O,X),pt=new re(0,0,O,X),Rt=!1,Pt=new xi,kt=!1,J=!1,nt=new Wt,gt=new G,Nt=new re,At={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},qt=!1;function _e(){return P===null?B:1}let U=n;function ge(C,q){return e.getContext(C,q)}try{let C={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:c,preserveDrawingBuffer:l,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"180"}`),e.addEventListener("webglcontextlost",lt,!1),e.addEventListener("webglcontextrestored",yt,!1),e.addEventListener("webglcontextcreationerror",at,!1),U===null){let q="webgl2";if(U=ge(q,C),U===null)throw ge(q)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(C){throw console.error("THREE.WebGLRenderer: "+C.message),C}let Vt,Dt,Et,ce,wt,Gt,Ae,H,T,M,F,k,W,V,tt,ot,ht,dt,it,ct,St,ft,et,_t;function z(){Vt=new v0(U),Vt.init(),ft=new Zg(U,Vt),Dt=new h0(U,Vt,t,ft),Et=new qg(U,Vt),Dt.reversedDepthBuffer&&d&&Et.buffers.depth.setReversed(!0),ce=new y0(U),wt=new Lg,Gt=new Yg(U,Vt,Et,wt,Dt,ft,ce),Ae=new d0(v),H=new g0(v),T=new Ef(U),et=new l0(U,T),M=new x0(U,T,ce,et),F=new S0(U,M,T,ce),it=new M0(U,Dt,Gt),ot=new u0(wt),k=new Ng(v,Ae,H,Vt,Dt,et,ot),W=new Qg(v,wt),V=new Ug,tt=new Vg(Vt),dt=new o0(v,Ae,H,Et,F,f,c),ht=new Wg(v,F,Dt),_t=new jg(U,ce,Dt,Et),ct=new c0(U,Vt,ce),St=new _0(U,Vt,ce),ce.programs=k.programs,v.capabilities=Dt,v.extensions=Vt,v.properties=wt,v.renderLists=V,v.shadowMap=ht,v.state=Et,v.info=ce}z();let rt=new bc(v,U);this.xr=rt,this.getContext=function(){return U},this.getContextAttributes=function(){return U.getContextAttributes()},this.forceContextLoss=function(){let C=Vt.get("WEBGL_lose_context");C&&C.loseContext()},this.forceContextRestore=function(){let C=Vt.get("WEBGL_lose_context");C&&C.restoreContext()},this.getPixelRatio=function(){return B},this.setPixelRatio=function(C){C!==void 0&&(B=C,this.setSize(O,X,!1))},this.getSize=function(C){return C.set(O,X)},this.setSize=function(C,q,Z=!0){if(rt.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}O=C,X=q,e.width=Math.floor(C*B),e.height=Math.floor(q*B),Z===!0&&(e.style.width=C+"px",e.style.height=q+"px"),this.setViewport(0,0,C,q)},this.getDrawingBufferSize=function(C){return C.set(O*B,X*B).floor()},this.setDrawingBufferSize=function(C,q,Z){O=C,X=q,B=Z,e.width=Math.floor(C*Z),e.height=Math.floor(q*Z),this.setViewport(0,0,C,q)},this.getCurrentViewport=function(C){return C.copy(R)},this.getViewport=function(C){return C.copy(st)},this.setViewport=function(C,q,Z,$){C.isVector4?st.set(C.x,C.y,C.z,C.w):st.set(C,q,Z,$),Et.viewport(R.copy(st).multiplyScalar(B).round())},this.getScissor=function(C){return C.copy(pt)},this.setScissor=function(C,q,Z,$){C.isVector4?pt.set(C.x,C.y,C.z,C.w):pt.set(C,q,Z,$),Et.scissor(L.copy(pt).multiplyScalar(B).round())},this.getScissorTest=function(){return Rt},this.setScissorTest=function(C){Et.setScissorTest(Rt=C)},this.setOpaqueSort=function(C){Q=C},this.setTransparentSort=function(C){j=C},this.getClearColor=function(C){return C.copy(dt.getClearColor())},this.setClearColor=function(){dt.setClearColor(...arguments)},this.getClearAlpha=function(){return dt.getClearAlpha()},this.setClearAlpha=function(){dt.setClearAlpha(...arguments)},this.clear=function(C=!0,q=!0,Z=!0){let $=0;if(C){let Y=!1;if(P!==null){let ut=P.texture.format;Y=ut===so||ut===io||ut===no}if(Y){let ut=P.texture.type,vt=ut===En||ut===pn||ut===Ws||ut===Xs||ut===to||ut===eo,Ct=dt.getClearColor(),Tt=dt.getClearAlpha(),Ft=Ct.r,Ot=Ct.g,It=Ct.b;vt?(g[0]=Ft,g[1]=Ot,g[2]=It,g[3]=Tt,U.clearBufferuiv(U.COLOR,0,g)):(x[0]=Ft,x[1]=Ot,x[2]=It,x[3]=Tt,U.clearBufferiv(U.COLOR,0,x))}else $|=U.COLOR_BUFFER_BIT}q&&($|=U.DEPTH_BUFFER_BIT),Z&&($|=U.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),U.clear($)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){e.removeEventListener("webglcontextlost",lt,!1),e.removeEventListener("webglcontextrestored",yt,!1),e.removeEventListener("webglcontextcreationerror",at,!1),dt.dispose(),V.dispose(),tt.dispose(),wt.dispose(),Ae.dispose(),H.dispose(),F.dispose(),et.dispose(),_t.dispose(),k.dispose(),rt.dispose(),rt.removeEventListener("sessionstart",Ue),rt.removeEventListener("sessionend",Ji),_n.stop()};function lt(C){C.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),y=!0}function yt(){console.log("THREE.WebGLRenderer: Context Restored."),y=!1;let C=ce.autoReset,q=ht.enabled,Z=ht.autoUpdate,$=ht.needsUpdate,Y=ht.type;z(),ce.autoReset=C,ht.enabled=q,ht.autoUpdate=Z,ht.needsUpdate=$,ht.type=Y}function at(C){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",C.statusMessage)}function K(C){let q=C.target;q.removeEventListener("dispose",K),Mt(q)}function Mt(C){Lt(C),wt.remove(C)}function Lt(C){let q=wt.get(C).programs;q!==void 0&&(q.forEach(function(Z){k.releaseProgram(Z)}),C.isShaderMaterial&&k.releaseShaderCache(C))}this.renderBufferDirect=function(C,q,Z,$,Y,ut){q===null&&(q=At);let vt=Y.isMesh&&Y.matrixWorld.determinant()<0,Ct=Bd(C,q,Z,$,Y);Et.setMaterial($,vt);let Tt=Z.index,Ft=1;if($.wireframe===!0){if(Tt=M.getWireframeAttribute(Z),Tt===void 0)return;Ft=2}let Ot=Z.drawRange,It=Z.attributes.position,jt=Ot.start*Ft,he=(Ot.start+Ot.count)*Ft;ut!==null&&(jt=Math.max(jt,ut.start*Ft),he=Math.min(he,(ut.start+ut.count)*Ft)),Tt!==null?(jt=Math.max(jt,0),he=Math.min(he,Tt.count)):It!=null&&(jt=Math.max(jt,0),he=Math.min(he,It.count));let we=he-jt;if(we<0||we===1/0)return;et.setup(Y,$,Ct,Z,Tt);let ve,fe=ct;if(Tt!==null&&(ve=T.get(Tt),fe=St,fe.setIndex(ve)),Y.isMesh)$.wireframe===!0?(Et.setLineWidth($.wireframeLinewidth*_e()),fe.setMode(U.LINES)):fe.setMode(U.TRIANGLES);else if(Y.isLine){let Ut=$.linewidth;Ut===void 0&&(Ut=1),Et.setLineWidth(Ut*_e()),Y.isLineSegments?fe.setMode(U.LINES):Y.isLineLoop?fe.setMode(U.LINE_LOOP):fe.setMode(U.LINE_STRIP)}else Y.isPoints?fe.setMode(U.POINTS):Y.isSprite&&fe.setMode(U.TRIANGLES);if(Y.isBatchedMesh)if(Y._multiDrawInstances!==null)Bs("THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection."),fe.renderMultiDrawInstances(Y._multiDrawStarts,Y._multiDrawCounts,Y._multiDrawCount,Y._multiDrawInstances);else if(Vt.get("WEBGL_multi_draw"))fe.renderMultiDraw(Y._multiDrawStarts,Y._multiDrawCounts,Y._multiDrawCount);else{let Ut=Y._multiDrawStarts,Se=Y._multiDrawCounts,se=Y._multiDrawCount,ln=Tt?T.get(Tt).bytesPerElement:1,bs=wt.get($).currentProgram.getUniforms();for(let cn=0;cn<se;cn++)bs.setValue(U,"_gl_DrawID",cn),fe.render(Ut[cn]/ln,Se[cn])}else if(Y.isInstancedMesh)fe.renderInstances(jt,we,Y.count);else if(Z.isInstancedBufferGeometry){let Ut=Z._maxInstanceCount!==void 0?Z._maxInstanceCount:1/0,Se=Math.min(Z.instanceCount,Ut);fe.renderInstances(jt,we,Se)}else fe.render(jt,we)};function zt(C,q,Z){C.transparent===!0&&C.side===pe&&C.forceSinglePass===!1?(C.side=He,C.needsUpdate=!0,Jr(C,q,Z),C.side=Bn,C.needsUpdate=!0,Jr(C,q,Z),C.side=pe):Jr(C,q,Z)}this.compile=function(C,q,Z=null){Z===null&&(Z=C),p=tt.get(Z),p.init(q),_.push(p),Z.traverseVisible(function(Y){Y.isLight&&Y.layers.test(q.layers)&&(p.pushLight(Y),Y.castShadow&&p.pushShadow(Y))}),C!==Z&&C.traverseVisible(function(Y){Y.isLight&&Y.layers.test(q.layers)&&(p.pushLight(Y),Y.castShadow&&p.pushShadow(Y))}),p.setupLights();let $=new Set;return C.traverse(function(Y){if(!(Y.isMesh||Y.isPoints||Y.isLine||Y.isSprite))return;let ut=Y.material;if(ut)if(Array.isArray(ut))for(let vt=0;vt<ut.length;vt++){let Ct=ut[vt];zt(Ct,Z,Y),$.add(Ct)}else zt(ut,Z,Y),$.add(ut)}),p=_.pop(),$},this.compileAsync=function(C,q,Z=null){let $=this.compile(C,q,Z);return new Promise(Y=>{function ut(){if($.forEach(function(vt){wt.get(vt).currentProgram.isReady()&&$.delete(vt)}),$.size===0){Y(C);return}setTimeout(ut,10)}Vt.get("KHR_parallel_shader_compile")!==null?ut():setTimeout(ut,10)})};let Kt=null;function Jt(C){Kt&&Kt(C)}function Ue(){_n.stop()}function Ji(){_n.start()}let _n=new Tu;_n.setAnimationLoop(Jt),typeof self<"u"&&_n.setContext(self),this.setAnimationLoop=function(C){Kt=C,rt.setAnimationLoop(C),C===null?_n.stop():_n.start()},rt.addEventListener("sessionstart",Ue),rt.addEventListener("sessionend",Ji),this.render=function(C,q){if(q!==void 0&&q.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(y===!0)return;if(C.matrixWorldAutoUpdate===!0&&C.updateMatrixWorld(),q.parent===null&&q.matrixWorldAutoUpdate===!0&&q.updateMatrixWorld(),rt.enabled===!0&&rt.isPresenting===!0&&(rt.cameraAutoUpdate===!0&&rt.updateCamera(q),q=rt.getCamera()),C.isScene===!0&&C.onBeforeRender(v,C,q,P),p=tt.get(C,_.length),p.init(q),_.push(p),nt.multiplyMatrices(q.projectionMatrix,q.matrixWorldInverse),Pt.setFromProjectionMatrix(nt,On,q.reversedDepth),J=this.localClippingEnabled,kt=ot.init(this.clippingPlanes,J),m=V.get(C,w.length),m.init(),w.push(m),rt.enabled===!0&&rt.isPresenting===!0){let ut=v.xr.getDepthSensingMesh();ut!==null&&hl(ut,q,-1/0,v.sortObjects)}hl(C,q,0,v.sortObjects),m.finish(),v.sortObjects===!0&&m.sort(Q,j),qt=rt.enabled===!1||rt.isPresenting===!1||rt.hasDepthSensing()===!1,qt&&dt.addToRenderList(m,C),this.info.render.frame++,kt===!0&&ot.beginShadows();let Z=p.state.shadowsArray;ht.render(Z,C,q),kt===!0&&ot.endShadows(),this.info.autoReset===!0&&this.info.reset();let $=m.opaque,Y=m.transmissive;if(p.setupLights(),q.isArrayCamera){let ut=q.cameras;if(Y.length>0)for(let vt=0,Ct=ut.length;vt<Ct;vt++){let Tt=ut[vt];Gc($,Y,C,Tt)}qt&&dt.render(C);for(let vt=0,Ct=ut.length;vt<Ct;vt++){let Tt=ut[vt];Hc(m,C,Tt,Tt.viewport)}}else Y.length>0&&Gc($,Y,C,q),qt&&dt.render(C),Hc(m,C,q);P!==null&&A===0&&(Gt.updateMultisampleRenderTarget(P),Gt.updateRenderTargetMipmap(P)),C.isScene===!0&&C.onAfterRender(v,C,q),et.resetDefaultState(),S=-1,b=null,_.pop(),_.length>0?(p=_[_.length-1],kt===!0&&ot.setGlobalState(v.clippingPlanes,p.state.camera)):p=null,w.pop(),w.length>0?m=w[w.length-1]:m=null};function hl(C,q,Z,$){if(C.visible===!1)return;if(C.layers.test(q.layers)){if(C.isGroup)Z=C.renderOrder;else if(C.isLOD)C.autoUpdate===!0&&C.update(q);else if(C.isLight)p.pushLight(C),C.castShadow&&p.pushShadow(C);else if(C.isSprite){if(!C.frustumCulled||Pt.intersectsSprite(C)){$&&Nt.setFromMatrixPosition(C.matrixWorld).applyMatrix4(nt);let vt=F.update(C),Ct=C.material;Ct.visible&&m.push(C,vt,Ct,Z,Nt.z,null)}}else if((C.isMesh||C.isLine||C.isPoints)&&(!C.frustumCulled||Pt.intersectsObject(C))){let vt=F.update(C),Ct=C.material;if($&&(C.boundingSphere!==void 0?(C.boundingSphere===null&&C.computeBoundingSphere(),Nt.copy(C.boundingSphere.center)):(vt.boundingSphere===null&&vt.computeBoundingSphere(),Nt.copy(vt.boundingSphere.center)),Nt.applyMatrix4(C.matrixWorld).applyMatrix4(nt)),Array.isArray(Ct)){let Tt=vt.groups;for(let Ft=0,Ot=Tt.length;Ft<Ot;Ft++){let It=Tt[Ft],jt=Ct[It.materialIndex];jt&&jt.visible&&m.push(C,vt,jt,Z,Nt.z,It)}}else Ct.visible&&m.push(C,vt,Ct,Z,Nt.z,null)}}let ut=C.children;for(let vt=0,Ct=ut.length;vt<Ct;vt++)hl(ut[vt],q,Z,$)}function Hc(C,q,Z,$){let Y=C.opaque,ut=C.transmissive,vt=C.transparent;p.setupLightsView(Z),kt===!0&&ot.setGlobalState(v.clippingPlanes,Z),$&&Et.viewport(R.copy($)),Y.length>0&&Kr(Y,q,Z),ut.length>0&&Kr(ut,q,Z),vt.length>0&&Kr(vt,q,Z),Et.buffers.depth.setTest(!0),Et.buffers.depth.setMask(!0),Et.buffers.color.setMask(!0),Et.setPolygonOffset(!1)}function Gc(C,q,Z,$){if((Z.isScene===!0?Z.overrideMaterial:null)!==null)return;p.state.transmissionRenderTarget[$.id]===void 0&&(p.state.transmissionRenderTarget[$.id]=new Ze(1,1,{generateMipmaps:!0,type:Vt.has("EXT_color_buffer_half_float")||Vt.has("EXT_color_buffer_float")?Hi:En,minFilter:Tn,samples:4,stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:ie.workingColorSpace}));let ut=p.state.transmissionRenderTarget[$.id],vt=$.viewport||R;ut.setSize(vt.z*v.transmissionResolutionScale,vt.w*v.transmissionResolutionScale);let Ct=v.getRenderTarget(),Tt=v.getActiveCubeFace(),Ft=v.getActiveMipmapLevel();v.setRenderTarget(ut),v.getClearColor(I),N=v.getClearAlpha(),N<1&&v.setClearColor(16777215,.5),v.clear(),qt&&dt.render(Z);let Ot=v.toneMapping;v.toneMapping=kn;let It=$.viewport;if($.viewport!==void 0&&($.viewport=void 0),p.setupLightsView($),kt===!0&&ot.setGlobalState(v.clippingPlanes,$),Kr(C,Z,$),Gt.updateMultisampleRenderTarget(ut),Gt.updateRenderTargetMipmap(ut),Vt.has("WEBGL_multisampled_render_to_texture")===!1){let jt=!1;for(let he=0,we=q.length;he<we;he++){let ve=q[he],fe=ve.object,Ut=ve.geometry,Se=ve.material,se=ve.group;if(Se.side===pe&&fe.layers.test($.layers)){let ln=Se.side;Se.side=He,Se.needsUpdate=!0,Wc(fe,Z,$,Ut,Se,se),Se.side=ln,Se.needsUpdate=!0,jt=!0}}jt===!0&&(Gt.updateMultisampleRenderTarget(ut),Gt.updateRenderTargetMipmap(ut))}v.setRenderTarget(Ct,Tt,Ft),v.setClearColor(I,N),It!==void 0&&($.viewport=It),v.toneMapping=Ot}function Kr(C,q,Z){let $=q.isScene===!0?q.overrideMaterial:null;for(let Y=0,ut=C.length;Y<ut;Y++){let vt=C[Y],Ct=vt.object,Tt=vt.geometry,Ft=vt.group,Ot=vt.material;Ot.allowOverride===!0&&$!==null&&(Ot=$),Ct.layers.test(Z.layers)&&Wc(Ct,q,Z,Tt,Ot,Ft)}}function Wc(C,q,Z,$,Y,ut){C.onBeforeRender(v,q,Z,$,Y,ut),C.modelViewMatrix.multiplyMatrices(Z.matrixWorldInverse,C.matrixWorld),C.normalMatrix.getNormalMatrix(C.modelViewMatrix),Y.onBeforeRender(v,q,Z,$,C,ut),Y.transparent===!0&&Y.side===pe&&Y.forceSinglePass===!1?(Y.side=He,Y.needsUpdate=!0,v.renderBufferDirect(Z,q,$,Y,C,ut),Y.side=Bn,Y.needsUpdate=!0,v.renderBufferDirect(Z,q,$,Y,C,ut),Y.side=pe):v.renderBufferDirect(Z,q,$,Y,C,ut),C.onAfterRender(v,q,Z,$,Y,ut)}function Jr(C,q,Z){q.isScene!==!0&&(q=At);let $=wt.get(C),Y=p.state.lights,ut=p.state.shadowsArray,vt=Y.state.version,Ct=k.getParameters(C,Y.state,ut,q,Z),Tt=k.getProgramCacheKey(Ct),Ft=$.programs;$.environment=C.isMeshStandardMaterial?q.environment:null,$.fog=q.fog,$.envMap=(C.isMeshStandardMaterial?H:Ae).get(C.envMap||$.environment),$.envMapRotation=$.environment!==null&&C.envMap===null?q.environmentRotation:C.envMapRotation,Ft===void 0&&(C.addEventListener("dispose",K),Ft=new Map,$.programs=Ft);let Ot=Ft.get(Tt);if(Ot!==void 0){if($.currentProgram===Ot&&$.lightsStateVersion===vt)return qc(C,Ct),Ot}else Ct.uniforms=k.getUniforms(C),C.onBeforeCompile(Ct,v),Ot=k.acquireProgram(Ct,Tt),Ft.set(Tt,Ot),$.uniforms=Ct.uniforms;let It=$.uniforms;return(!C.isShaderMaterial&&!C.isRawShaderMaterial||C.clipping===!0)&&(It.clippingPlanes=ot.uniform),qc(C,Ct),$.needsLights=Vd(C),$.lightsStateVersion=vt,$.needsLights&&(It.ambientLightColor.value=Y.state.ambient,It.lightProbe.value=Y.state.probe,It.directionalLights.value=Y.state.directional,It.directionalLightShadows.value=Y.state.directionalShadow,It.spotLights.value=Y.state.spot,It.spotLightShadows.value=Y.state.spotShadow,It.rectAreaLights.value=Y.state.rectArea,It.ltc_1.value=Y.state.rectAreaLTC1,It.ltc_2.value=Y.state.rectAreaLTC2,It.pointLights.value=Y.state.point,It.pointLightShadows.value=Y.state.pointShadow,It.hemisphereLights.value=Y.state.hemi,It.directionalShadowMap.value=Y.state.directionalShadowMap,It.directionalShadowMatrix.value=Y.state.directionalShadowMatrix,It.spotShadowMap.value=Y.state.spotShadowMap,It.spotLightMatrix.value=Y.state.spotLightMatrix,It.spotLightMap.value=Y.state.spotLightMap,It.pointShadowMap.value=Y.state.pointShadowMap,It.pointShadowMatrix.value=Y.state.pointShadowMatrix),$.currentProgram=Ot,$.uniformsList=null,Ot}function Xc(C){if(C.uniformsList===null){let q=C.currentProgram.getUniforms();C.uniformsList=Ks.seqWithValue(q.seq,C.uniforms)}return C.uniformsList}function qc(C,q){let Z=wt.get(C);Z.outputColorSpace=q.outputColorSpace,Z.batching=q.batching,Z.batchingColor=q.batchingColor,Z.instancing=q.instancing,Z.instancingColor=q.instancingColor,Z.instancingMorph=q.instancingMorph,Z.skinning=q.skinning,Z.morphTargets=q.morphTargets,Z.morphNormals=q.morphNormals,Z.morphColors=q.morphColors,Z.morphTargetsCount=q.morphTargetsCount,Z.numClippingPlanes=q.numClippingPlanes,Z.numIntersection=q.numClipIntersection,Z.vertexAlphas=q.vertexAlphas,Z.vertexTangents=q.vertexTangents,Z.toneMapping=q.toneMapping}function Bd(C,q,Z,$,Y){q.isScene!==!0&&(q=At),Gt.resetTextureUnits();let ut=q.fog,vt=$.isMeshStandardMaterial?q.environment:null,Ct=P===null?v.outputColorSpace:P.isXRRenderTarget===!0?P.texture.colorSpace:mi,Tt=($.isMeshStandardMaterial?H:Ae).get($.envMap||vt),Ft=$.vertexColors===!0&&!!Z.attributes.color&&Z.attributes.color.itemSize===4,Ot=!!Z.attributes.tangent&&(!!$.normalMap||$.anisotropy>0),It=!!Z.morphAttributes.position,jt=!!Z.morphAttributes.normal,he=!!Z.morphAttributes.color,we=kn;$.toneMapped&&(P===null||P.isXRRenderTarget===!0)&&(we=v.toneMapping);let ve=Z.morphAttributes.position||Z.morphAttributes.normal||Z.morphAttributes.color,fe=ve!==void 0?ve.length:0,Ut=wt.get($),Se=p.state.lights;if(kt===!0&&(J===!0||C!==b)){let je=C===b&&$.id===S;ot.setState($,C,je)}let se=!1;$.version===Ut.__version?(Ut.needsLights&&Ut.lightsStateVersion!==Se.state.version||Ut.outputColorSpace!==Ct||Y.isBatchedMesh&&Ut.batching===!1||!Y.isBatchedMesh&&Ut.batching===!0||Y.isBatchedMesh&&Ut.batchingColor===!0&&Y.colorTexture===null||Y.isBatchedMesh&&Ut.batchingColor===!1&&Y.colorTexture!==null||Y.isInstancedMesh&&Ut.instancing===!1||!Y.isInstancedMesh&&Ut.instancing===!0||Y.isSkinnedMesh&&Ut.skinning===!1||!Y.isSkinnedMesh&&Ut.skinning===!0||Y.isInstancedMesh&&Ut.instancingColor===!0&&Y.instanceColor===null||Y.isInstancedMesh&&Ut.instancingColor===!1&&Y.instanceColor!==null||Y.isInstancedMesh&&Ut.instancingMorph===!0&&Y.morphTexture===null||Y.isInstancedMesh&&Ut.instancingMorph===!1&&Y.morphTexture!==null||Ut.envMap!==Tt||$.fog===!0&&Ut.fog!==ut||Ut.numClippingPlanes!==void 0&&(Ut.numClippingPlanes!==ot.numPlanes||Ut.numIntersection!==ot.numIntersection)||Ut.vertexAlphas!==Ft||Ut.vertexTangents!==Ot||Ut.morphTargets!==It||Ut.morphNormals!==jt||Ut.morphColors!==he||Ut.toneMapping!==we||Ut.morphTargetsCount!==fe)&&(se=!0):(se=!0,Ut.__version=$.version);let ln=Ut.currentProgram;se===!0&&(ln=Jr($,q,Y));let bs=!1,cn=!1,lr=!1,be=ln.getUniforms(),yn=Ut.uniforms;if(Et.useProgram(ln.program)&&(bs=!0,cn=!0,lr=!0),$.id!==S&&(S=$.id,cn=!0),bs||b!==C){Et.buffers.depth.getReversed()&&C.reversedDepth!==!0&&(C._reversedDepth=!0,C.updateProjectionMatrix()),be.setValue(U,"projectionMatrix",C.projectionMatrix),be.setValue(U,"viewMatrix",C.matrixWorldInverse);let nn=be.map.cameraPosition;nn!==void 0&&nn.setValue(U,gt.setFromMatrixPosition(C.matrixWorld)),Dt.logarithmicDepthBuffer&&be.setValue(U,"logDepthBufFC",2/(Math.log(C.far+1)/Math.LN2)),($.isMeshPhongMaterial||$.isMeshToonMaterial||$.isMeshLambertMaterial||$.isMeshBasicMaterial||$.isMeshStandardMaterial||$.isShaderMaterial)&&be.setValue(U,"isOrthographic",C.isOrthographicCamera===!0),b!==C&&(b=C,cn=!0,lr=!0)}if(Y.isSkinnedMesh){be.setOptional(U,Y,"bindMatrix"),be.setOptional(U,Y,"bindMatrixInverse");let je=Y.skeleton;je&&(je.boneTexture===null&&je.computeBoneTexture(),be.setValue(U,"boneTexture",je.boneTexture,Gt))}Y.isBatchedMesh&&(be.setOptional(U,Y,"batchingTexture"),be.setValue(U,"batchingTexture",Y._matricesTexture,Gt),be.setOptional(U,Y,"batchingIdTexture"),be.setValue(U,"batchingIdTexture",Y._indirectTexture,Gt),be.setOptional(U,Y,"batchingColorTexture"),Y._colorsTexture!==null&&be.setValue(U,"batchingColorTexture",Y._colorsTexture,Gt));let Mn=Z.morphAttributes;if((Mn.position!==void 0||Mn.normal!==void 0||Mn.color!==void 0)&&it.update(Y,Z,ln),(cn||Ut.receiveShadow!==Y.receiveShadow)&&(Ut.receiveShadow=Y.receiveShadow,be.setValue(U,"receiveShadow",Y.receiveShadow)),$.isMeshGouraudMaterial&&$.envMap!==null&&(yn.envMap.value=Tt,yn.flipEnvMap.value=Tt.isCubeTexture&&Tt.isRenderTargetTexture===!1?-1:1),$.isMeshStandardMaterial&&$.envMap===null&&q.environment!==null&&(yn.envMapIntensity.value=q.environmentIntensity),cn&&(be.setValue(U,"toneMappingExposure",v.toneMappingExposure),Ut.needsLights&&kd(yn,lr),ut&&$.fog===!0&&W.refreshFogUniforms(yn,ut),W.refreshMaterialUniforms(yn,$,B,X,p.state.transmissionRenderTarget[C.id]),Ks.upload(U,Xc(Ut),yn,Gt)),$.isShaderMaterial&&$.uniformsNeedUpdate===!0&&(Ks.upload(U,Xc(Ut),yn,Gt),$.uniformsNeedUpdate=!1),$.isSpriteMaterial&&be.setValue(U,"center",Y.center),be.setValue(U,"modelViewMatrix",Y.modelViewMatrix),be.setValue(U,"normalMatrix",Y.normalMatrix),be.setValue(U,"modelMatrix",Y.matrixWorld),$.isShaderMaterial||$.isRawShaderMaterial){let je=$.uniformsGroups;for(let nn=0,ul=je.length;nn<ul;nn++){let Qi=je[nn];_t.update(Qi,ln),_t.bind(Qi,ln)}}return ln}function kd(C,q){C.ambientLightColor.needsUpdate=q,C.lightProbe.needsUpdate=q,C.directionalLights.needsUpdate=q,C.directionalLightShadows.needsUpdate=q,C.pointLights.needsUpdate=q,C.pointLightShadows.needsUpdate=q,C.spotLights.needsUpdate=q,C.spotLightShadows.needsUpdate=q,C.rectAreaLights.needsUpdate=q,C.hemisphereLights.needsUpdate=q}function Vd(C){return C.isMeshLambertMaterial||C.isMeshToonMaterial||C.isMeshPhongMaterial||C.isMeshStandardMaterial||C.isShadowMaterial||C.isShaderMaterial&&C.lights===!0}this.getActiveCubeFace=function(){return E},this.getActiveMipmapLevel=function(){return A},this.getRenderTarget=function(){return P},this.setRenderTargetTextures=function(C,q,Z){let $=wt.get(C);$.__autoAllocateDepthBuffer=C.resolveDepthBuffer===!1,$.__autoAllocateDepthBuffer===!1&&($.__useRenderToTexture=!1),wt.get(C.texture).__webglTexture=q,wt.get(C.depthTexture).__webglTexture=$.__autoAllocateDepthBuffer?void 0:Z,$.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(C,q){let Z=wt.get(C);Z.__webglFramebuffer=q,Z.__useDefaultFramebuffer=q===void 0};let Hd=U.createFramebuffer();this.setRenderTarget=function(C,q=0,Z=0){P=C,E=q,A=Z;let $=!0,Y=null,ut=!1,vt=!1;if(C){let Tt=wt.get(C);if(Tt.__useDefaultFramebuffer!==void 0)Et.bindFramebuffer(U.FRAMEBUFFER,null),$=!1;else if(Tt.__webglFramebuffer===void 0)Gt.setupRenderTarget(C);else if(Tt.__hasExternalTextures)Gt.rebindTextures(C,wt.get(C.texture).__webglTexture,wt.get(C.depthTexture).__webglTexture);else if(C.depthBuffer){let It=C.depthTexture;if(Tt.__boundDepthTexture!==It){if(It!==null&&wt.has(It)&&(C.width!==It.image.width||C.height!==It.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");Gt.setupDepthRenderbuffer(C)}}let Ft=C.texture;(Ft.isData3DTexture||Ft.isDataArrayTexture||Ft.isCompressedArrayTexture)&&(vt=!0);let Ot=wt.get(C).__webglFramebuffer;C.isWebGLCubeRenderTarget?(Array.isArray(Ot[q])?Y=Ot[q][Z]:Y=Ot[q],ut=!0):C.samples>0&&Gt.useMultisampledRTT(C)===!1?Y=wt.get(C).__webglMultisampledFramebuffer:Array.isArray(Ot)?Y=Ot[Z]:Y=Ot,R.copy(C.viewport),L.copy(C.scissor),D=C.scissorTest}else R.copy(st).multiplyScalar(B).floor(),L.copy(pt).multiplyScalar(B).floor(),D=Rt;if(Z!==0&&(Y=Hd),Et.bindFramebuffer(U.FRAMEBUFFER,Y)&&$&&Et.drawBuffers(C,Y),Et.viewport(R),Et.scissor(L),Et.setScissorTest(D),ut){let Tt=wt.get(C.texture);U.framebufferTexture2D(U.FRAMEBUFFER,U.COLOR_ATTACHMENT0,U.TEXTURE_CUBE_MAP_POSITIVE_X+q,Tt.__webglTexture,Z)}else if(vt){let Tt=q;for(let Ft=0;Ft<C.textures.length;Ft++){let Ot=wt.get(C.textures[Ft]);U.framebufferTextureLayer(U.FRAMEBUFFER,U.COLOR_ATTACHMENT0+Ft,Ot.__webglTexture,Z,Tt)}}else if(C!==null&&Z!==0){let Tt=wt.get(C.texture);U.framebufferTexture2D(U.FRAMEBUFFER,U.COLOR_ATTACHMENT0,U.TEXTURE_2D,Tt.__webglTexture,Z)}S=-1},this.readRenderTargetPixels=function(C,q,Z,$,Y,ut,vt,Ct=0){if(!(C&&C.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Tt=wt.get(C).__webglFramebuffer;if(C.isWebGLCubeRenderTarget&&vt!==void 0&&(Tt=Tt[vt]),Tt){Et.bindFramebuffer(U.FRAMEBUFFER,Tt);try{let Ft=C.textures[Ct],Ot=Ft.format,It=Ft.type;if(!Dt.textureFormatReadable(Ot)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!Dt.textureTypeReadable(It)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}q>=0&&q<=C.width-$&&Z>=0&&Z<=C.height-Y&&(C.textures.length>1&&U.readBuffer(U.COLOR_ATTACHMENT0+Ct),U.readPixels(q,Z,$,Y,ft.convert(Ot),ft.convert(It),ut))}finally{let Ft=P!==null?wt.get(P).__webglFramebuffer:null;Et.bindFramebuffer(U.FRAMEBUFFER,Ft)}}},this.readRenderTargetPixelsAsync=async function(C,q,Z,$,Y,ut,vt,Ct=0){if(!(C&&C.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Tt=wt.get(C).__webglFramebuffer;if(C.isWebGLCubeRenderTarget&&vt!==void 0&&(Tt=Tt[vt]),Tt)if(q>=0&&q<=C.width-$&&Z>=0&&Z<=C.height-Y){Et.bindFramebuffer(U.FRAMEBUFFER,Tt);let Ft=C.textures[Ct],Ot=Ft.format,It=Ft.type;if(!Dt.textureFormatReadable(Ot))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!Dt.textureTypeReadable(It))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let jt=U.createBuffer();U.bindBuffer(U.PIXEL_PACK_BUFFER,jt),U.bufferData(U.PIXEL_PACK_BUFFER,ut.byteLength,U.STREAM_READ),C.textures.length>1&&U.readBuffer(U.COLOR_ATTACHMENT0+Ct),U.readPixels(q,Z,$,Y,ft.convert(Ot),ft.convert(It),0);let he=P!==null?wt.get(P).__webglFramebuffer:null;Et.bindFramebuffer(U.FRAMEBUFFER,he);let we=U.fenceSync(U.SYNC_GPU_COMMANDS_COMPLETE,0);return U.flush(),await Qh(U,we,4),U.bindBuffer(U.PIXEL_PACK_BUFFER,jt),U.getBufferSubData(U.PIXEL_PACK_BUFFER,0,ut),U.deleteBuffer(jt),U.deleteSync(we),ut}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(C,q=null,Z=0){let $=Math.pow(2,-Z),Y=Math.floor(C.image.width*$),ut=Math.floor(C.image.height*$),vt=q!==null?q.x:0,Ct=q!==null?q.y:0;Gt.setTexture2D(C,0),U.copyTexSubImage2D(U.TEXTURE_2D,Z,0,0,vt,Ct,Y,ut),Et.unbindTexture()};let Gd=U.createFramebuffer(),Wd=U.createFramebuffer();this.copyTextureToTexture=function(C,q,Z=null,$=null,Y=0,ut=null){ut===null&&(Y!==0?(Bs("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),ut=Y,Y=0):ut=0);let vt,Ct,Tt,Ft,Ot,It,jt,he,we,ve=C.isCompressedTexture?C.mipmaps[ut]:C.image;if(Z!==null)vt=Z.max.x-Z.min.x,Ct=Z.max.y-Z.min.y,Tt=Z.isBox3?Z.max.z-Z.min.z:1,Ft=Z.min.x,Ot=Z.min.y,It=Z.isBox3?Z.min.z:0;else{let Mn=Math.pow(2,-Y);vt=Math.floor(ve.width*Mn),Ct=Math.floor(ve.height*Mn),C.isDataArrayTexture?Tt=ve.depth:C.isData3DTexture?Tt=Math.floor(ve.depth*Mn):Tt=1,Ft=0,Ot=0,It=0}$!==null?(jt=$.x,he=$.y,we=$.z):(jt=0,he=0,we=0);let fe=ft.convert(q.format),Ut=ft.convert(q.type),Se;q.isData3DTexture?(Gt.setTexture3D(q,0),Se=U.TEXTURE_3D):q.isDataArrayTexture||q.isCompressedArrayTexture?(Gt.setTexture2DArray(q,0),Se=U.TEXTURE_2D_ARRAY):(Gt.setTexture2D(q,0),Se=U.TEXTURE_2D),U.pixelStorei(U.UNPACK_FLIP_Y_WEBGL,q.flipY),U.pixelStorei(U.UNPACK_PREMULTIPLY_ALPHA_WEBGL,q.premultiplyAlpha),U.pixelStorei(U.UNPACK_ALIGNMENT,q.unpackAlignment);let se=U.getParameter(U.UNPACK_ROW_LENGTH),ln=U.getParameter(U.UNPACK_IMAGE_HEIGHT),bs=U.getParameter(U.UNPACK_SKIP_PIXELS),cn=U.getParameter(U.UNPACK_SKIP_ROWS),lr=U.getParameter(U.UNPACK_SKIP_IMAGES);U.pixelStorei(U.UNPACK_ROW_LENGTH,ve.width),U.pixelStorei(U.UNPACK_IMAGE_HEIGHT,ve.height),U.pixelStorei(U.UNPACK_SKIP_PIXELS,Ft),U.pixelStorei(U.UNPACK_SKIP_ROWS,Ot),U.pixelStorei(U.UNPACK_SKIP_IMAGES,It);let be=C.isDataArrayTexture||C.isData3DTexture,yn=q.isDataArrayTexture||q.isData3DTexture;if(C.isDepthTexture){let Mn=wt.get(C),je=wt.get(q),nn=wt.get(Mn.__renderTarget),ul=wt.get(je.__renderTarget);Et.bindFramebuffer(U.READ_FRAMEBUFFER,nn.__webglFramebuffer),Et.bindFramebuffer(U.DRAW_FRAMEBUFFER,ul.__webglFramebuffer);for(let Qi=0;Qi<Tt;Qi++)be&&(U.framebufferTextureLayer(U.READ_FRAMEBUFFER,U.COLOR_ATTACHMENT0,wt.get(C).__webglTexture,Y,It+Qi),U.framebufferTextureLayer(U.DRAW_FRAMEBUFFER,U.COLOR_ATTACHMENT0,wt.get(q).__webglTexture,ut,we+Qi)),U.blitFramebuffer(Ft,Ot,vt,Ct,jt,he,vt,Ct,U.DEPTH_BUFFER_BIT,U.NEAREST);Et.bindFramebuffer(U.READ_FRAMEBUFFER,null),Et.bindFramebuffer(U.DRAW_FRAMEBUFFER,null)}else if(Y!==0||C.isRenderTargetTexture||wt.has(C)){let Mn=wt.get(C),je=wt.get(q);Et.bindFramebuffer(U.READ_FRAMEBUFFER,Gd),Et.bindFramebuffer(U.DRAW_FRAMEBUFFER,Wd);for(let nn=0;nn<Tt;nn++)be?U.framebufferTextureLayer(U.READ_FRAMEBUFFER,U.COLOR_ATTACHMENT0,Mn.__webglTexture,Y,It+nn):U.framebufferTexture2D(U.READ_FRAMEBUFFER,U.COLOR_ATTACHMENT0,U.TEXTURE_2D,Mn.__webglTexture,Y),yn?U.framebufferTextureLayer(U.DRAW_FRAMEBUFFER,U.COLOR_ATTACHMENT0,je.__webglTexture,ut,we+nn):U.framebufferTexture2D(U.DRAW_FRAMEBUFFER,U.COLOR_ATTACHMENT0,U.TEXTURE_2D,je.__webglTexture,ut),Y!==0?U.blitFramebuffer(Ft,Ot,vt,Ct,jt,he,vt,Ct,U.COLOR_BUFFER_BIT,U.NEAREST):yn?U.copyTexSubImage3D(Se,ut,jt,he,we+nn,Ft,Ot,vt,Ct):U.copyTexSubImage2D(Se,ut,jt,he,Ft,Ot,vt,Ct);Et.bindFramebuffer(U.READ_FRAMEBUFFER,null),Et.bindFramebuffer(U.DRAW_FRAMEBUFFER,null)}else yn?C.isDataTexture||C.isData3DTexture?U.texSubImage3D(Se,ut,jt,he,we,vt,Ct,Tt,fe,Ut,ve.data):q.isCompressedArrayTexture?U.compressedTexSubImage3D(Se,ut,jt,he,we,vt,Ct,Tt,fe,ve.data):U.texSubImage3D(Se,ut,jt,he,we,vt,Ct,Tt,fe,Ut,ve):C.isDataTexture?U.texSubImage2D(U.TEXTURE_2D,ut,jt,he,vt,Ct,fe,Ut,ve.data):C.isCompressedTexture?U.compressedTexSubImage2D(U.TEXTURE_2D,ut,jt,he,ve.width,ve.height,fe,ve.data):U.texSubImage2D(U.TEXTURE_2D,ut,jt,he,vt,Ct,fe,Ut,ve);U.pixelStorei(U.UNPACK_ROW_LENGTH,se),U.pixelStorei(U.UNPACK_IMAGE_HEIGHT,ln),U.pixelStorei(U.UNPACK_SKIP_PIXELS,bs),U.pixelStorei(U.UNPACK_SKIP_ROWS,cn),U.pixelStorei(U.UNPACK_SKIP_IMAGES,lr),ut===0&&q.generateMipmaps&&U.generateMipmap(Se),Et.unbindTexture()},this.initRenderTarget=function(C){wt.get(C).__webglFramebuffer===void 0&&Gt.setupRenderTarget(C)},this.initTexture=function(C){C.isCubeTexture?Gt.setTextureCube(C,0):C.isData3DTexture?Gt.setTexture3D(C,0):C.isDataArrayTexture||C.isCompressedArrayTexture?Gt.setTexture2DArray(C,0):Gt.setTexture2D(C,0),Et.unbindTexture()},this.resetState=function(){E=0,A=0,P=null,Et.reset(),et.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return On}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=ie._getDrawingBufferColorSpace(t),e.unpackColorSpace=ie._getUnpackColorSpace()}};var Qs={schema:"camp-seam/1",id:"forest-wakakusa",note:"森(A)の北口 → 右へ曲がる接続路 → 草地(B)の hub-side。単位はm、角度は度（北=-Z、時計回り）",stages:{A:{id:"ouudou-forest",source:"fantasy-forest",role:"world",port:{ids:["north-left","north-right"],position:[3.4,-53],headingDeg:0,halfWidth:.95,eye:1.6,fov:50}},B:{id:"ouudou6-01-wakakusa",source:"fantasy-wakakusa",role:"placed",port:{id:"hub-side",positionLocal:[-.6,17],headingDegLocal:14,halfWidth:1.22,eye:1.7,fov:47.99}}},transform:{headingDeg:105.63,origin:[53,2.9,-56.7],rule:"headingDeg = A太陽方位(41.63) - B太陽方位(-64)。影の向きが両区画で揃う角度"},corridor:{start:[3.4,-53],straight:4,radius:15,turnDeg:127},blend:{forestCentre:[0,-14],ring:[53,64],along:[8,34],near:[7,15],rect:[-80,-130,190,200]},patch:{rect:[-14,-96,40,-44],cell:.3},camera:{reveal:[-12,22],vegetation:[-32,-18],grass:[-16,2],forestFx:[10,40],eye:[14,40],fov:[14,40]},walk:{forestMargin:2.6,corridorMargin:[2.4,5.5],meadowLat:9,meadowEnd:104}};var Hn=Qs,ko=(i,t=0,e=1)=>i<t?t:i>e?e:i,Gi=(i,t,e)=>i+(t-i)*e,mn=(i,t,e)=>(e=ko((e-i)/(t-i)),e*e*(3-2*e)),Ec=Qs.transform.headingDeg*Math.PI/180,[Pu,nv,Iu]=Qs.transform.origin,Ac=Math.sin(Ec),Cc=-Math.cos(Ec),Nu=-Cc,Lu=Ac,js=Ec,Xi=nv,Je=(i,t)=>[Pu+i*Nu-t*Ac,Iu+i*Lu-t*Cc],ti=(i,t)=>(i-=Pu,t-=Iu,[i*Nu+t*Lu,-(i*Ac+t*Cc)]),Tc=(()=>{let i=Qs.corridor,t=[],[e,n]=i.start,s=i.radius,r=e+s,a=n-i.straight,o=i.turnDeg*Math.PI/180;for(let l=0;l<4;l++)t.push([e,n-i.straight*l/4]);let c=Math.ceil(s*o/1.2);for(let l=0;l<=c;l++){let h=o*l/c;t.push([r-s*Math.cos(h),a-s*Math.sin(h)])}return t})(),Du=[...Tc.filter((i,t)=>t%3===0&&t<Tc.length-3).map(i=>ti(...i)),[-5,28]],Qn=(()=>{let i=[...Tc.slice(0,-1)],t=[[-5,28],[-.6,17],[1,8],[.95,1]].map(s=>Je(...s)),e=i.length-1,n=[i[e-1],i[e],...t];for(let s=1;s<n.length-2;s++)for(let r=s>1?0:1;r<8;r++){let a=r/8,[o,c,l,h]=[n[s-1],n[s],n[s+1],n[s+2]],u=d=>.5*(2*c[d]+(l[d]-o[d])*a+(2*o[d]-5*c[d]+4*l[d]-h[d])*a*a+(3*c[d]-o[d]-3*l[d]+h[d])*a*a*a);i.push([u(0),u(1)])}return i.push(n[n.length-2]),i})(),jn=[0];for(let i=1;i<Qn.length;i++)jn.push(jn[i-1]+Math.hypot(Qn[i][0]-Qn[i-1][0],Qn[i][1]-Qn[i-1][1]));var qi=jn.at(-1);function Cn(i,t){let e=1e18,n=0,s=0;for(let a=0;a<Qn.length-1;a++){let o=Qn[a],c=Qn[a+1],l=c[0]-o[0],h=c[1]-o[1],u=l*l+h*h,d=i-o[0],f=t-o[1],g=ko((d*l+f*h)/u),x=d-l*g,m=f-h*g,p=x*x+m*m;p<e&&(e=p,n=jn[a]+(jn[a+1]-jn[a])*g,s=l*m-h*x>0?1:-1)}let r=Math.sqrt(e);return{s:n,d:r,lat:s*r}}function Si(i){i=ko(i,0,qi-1e-4);let t=0;for(;jn[t+1]<=i;)t++;let e=(i-jn[t])/(jn[t+1]-jn[t]),n=Qn[t],s=Qn[t+1],r=Math.hypot(s[0]-n[0],s[1]-n[1]);return{x:Gi(n[0],s[0],e),z:Gi(n[1],s[1],e),tx:(s[0]-n[0])/r,tz:(s[1]-n[1])/r}}var Mi=Qs.blend;function iv(i,t){let e=Cn(i,t),n=Math.hypot(i-Mi.forestCentre[0],t-Mi.forestCentre[1]),s=2.6*Math.sin(i*.21+1.3)*Math.cos(t*.17)+1.5*Math.sin(i*.47+t*.39),r=mn(Mi.ring[0],Mi.ring[1],n+s),a=mn(Mi.along[0],Mi.along[1],e.s+s*.5),o=1-mn(Mi.near[0],Mi.near[1],e.d),c=t>-53&&e.s<1?0:1;return ko(Gi(r,a,o*c))}var Wi=Mi.rect,zr=[Math.round(Wi[2]/.5),Math.round(Wi[3]/.5)],vs=(()=>{let[i,t]=zr,e=new Float32Array(i*t);for(let n=0;n<t;n++)for(let s=0;s<i;s++)e[n*i+s]=iv(Wi[0]+(s+.5)*.5,Wi[1]+(n+.5)*.5);return e})();function Rn(i,t){let e=(i-Wi[0])/.5-.5,n=(t-Wi[1])/.5-.5,s=Math.floor(e),r=Math.floor(n),[a,o]=zr;if(s<0||r<0||s>=a-1||r>=o-1)return 1;let c=e-s,l=n-r,h=r*a+s;return Gi(Gi(vs[h],vs[h+1],c),Gi(vs[h+a],vs[h+a+1],c),l)}var Uu=(i,t)=>Rn(...Je(i,t)),Fr={f:null,m:null},Vo=(i,t)=>{Fr[i]=t};function Fu(i,t,e){let n=Rn(i,t);if(n<=0||!Fr.m)return e;if(n<1){let s=Math.max(0,Math.hypot(i,t+16)-42),r=Cn(i,t);e-=s*s*.0035*(1-mn(8,26,r.d))}return Gi(e,Fr.m(...ti(i,t))+Xi,n)}function zu(i,t,e){let[n,s]=Je(i,t),r=Rn(n,s);if(r>=1||!Fr.f)return e;let a=Fr.f(n,s),o=Math.max(0,Math.hypot(n,s+16)-42);return r>0&&(a-=o*o*.0035*(1-mn(8,26,Cn(n,s).d))),Gi(a-Xi,e,r)}function Ho(i,t){let e=Cn(i,t);return e.s<=0?t+53>0?-(t+53):0:e.s}var Ou=(i,t)=>{let e=Math.sin(i*12.9898+t*78.233)*43758.5453;return e-Math.floor(e)},Me={sB:{value:null},sBR:{value:null},sPR:{value:null},sOn:{value:0},sReveal:{value:0},sVeg:{value:0},sGrass:{value:0},sFx:{value:1},sO:{value:null},sD:{value:null},sPatch:{value:0}},Go=`uniform sampler2D sB; uniform vec4 sBR,sPR; uniform float sOn,sReveal,sVeg,sGrass,sFx,sPatch; uniform vec2 sO,sD;
float sBw(vec2 w){ vec2 q=(w-sBR.xy)/sBR.zw; return (q.x<0.||q.y<0.||q.x>1.||q.y>1.)?1.:textureLod(sB,q,0.).r; }
bool sIn(vec2 w){ return all(greaterThan(w,sPR.xy))&&all(lessThan(w,sPR.zw)); }
`,Bu=`vec3 sInv(vec3 D){ vec3 y=pow(clamp(D,0.,1.),vec3(2.2))/mix(vec3(1.),vec3(1.028,1.,.964),sFx); y=min(y,vec3(1.));
 vec3 c=y; for(int i=0;i<3;i++) c-=(.9*c+.1*c*c*(3.-2.*c)-y)/(.9+.6*c*(1.-c)); float l=dot(c,vec3(.2126,.7152,.0722)); c=clamp((c-.07*l)/.93,0.,.9995);
 vec3 a=2.43*c-2.51,b=.59*c-.03; return (-b-sqrt(max(b*b-.56*a*c,0.)))/(2.*a)/.62; }
`;function Or(i){let[t,e,n,s]=Hn.patch.rect,r=Hn.patch.cell,a=Math.round((n-t)/r),o=Math.round((s-e)/r),c=new Float32Array((a+1)*(o+1)*3),l=new Float32Array(c.length),h=new Uint32Array(a*o*6),u=new G,d=0;for(let g=0;g<=o;g++)for(let x=0;x<=a;x++,d+=3){let m=t+x*r,p=e+g*r,w=Math.min(x,g,a-x,o-g)*r;c[d]=m,c[d+1]=i.height(m,p)-.07*(1-Math.min(1,w/.7)),c[d+2]=p,i.normal(m,p,u),l[d]=u.x,l[d+1]=u.y,l[d+2]=u.z}d=0;for(let g=0;g<o;g++)for(let x=0;x<a;x++){let m=g*(a+1)+x;h[d++]=m,h[d++]=m+a+1,h[d++]=m+1,h[d++]=m+1,h[d++]=m+a+1,h[d++]=m+a+2}let f=new ue;return f.setAttribute("position",new te(c,3)),f.setAttribute("normal",new te(l,3)),f.setIndex(new te(h,1)),Or.last=f}function ku(i,t,e,n){let s=[],r=c=>/oak|twin|giant/.test(c.k),a=(c,l,h)=>![...i,...s].some(u=>!u.skip&&Math.hypot(u.x-c,u.z-l)<h*(u.shrub?.55:1));for(let c of i){if(c.hero)continue;let l=Rn(c.x,c.z),h=Cn(c.x,c.z);!(h.s>0&&h.d<24)&&l<.02||(c.skip=1,!(t.dist(c.x,c.z)<(c.shrub?2.6:r(c)?2.5:1.9)||e()<mn(.3,.8,l))&&s.push({...c,skip:0,nw:1}))}let o=(c,l,h,u,d)=>s.push({k:c,x:l,z:h,a:e()*6.283,s:u,d:d?0:.05,shrub:d?1:void 0,nw:1});for(let c=0,l=0;c<1600&&l<(n?34:46);c++){let h=e()*36-2,u=(e()<.5?-1:1)*(3.2+e()*e()*15),d=Si(Math.max(0,h)),f=d.x-d.tz*u,g=d.z+d.tx*u-Math.min(0,h),x=Rn(f,g);if(x>.72||x<.06||t.dist(f,g)<2||e()<x*.9||!a(f,g,x<.3?3.4:4.4))continue;let m=x<.22&&e()<.3?e()<.5?"beech_twin":"oak_lean":["young0","young1","young2"][e()*3|0];o(m,f,g,(1.15-.5*x)*(.82+.3*e())),l++}for(let c=0,l=0;c<2600&&l<(n?50:84);c++){let h=e()*40,u=(e()<.5?-1:1)*(2.4+e()*13),d=Si(h),f=d.x-d.tz*u,g=d.z+d.tx*u,x=Rn(f,g);x>.86||t.dist(f,g)<2.6||e()>mn(-.1,.35,x)*(1-mn(.55,.9,x))+.1||!a(f,g,1.7)||(o(e()<.5?"sapling0":e()<.5?"sapling1":"sapling2",f,g,(.95-.5*x)*(.7+.5*e()),1),l++)}return s}function Vu({G:i,R:t,put:e,dens:n,mix:s,ss:r,fbm:a,taken:o}){let[c,l,h,u]=[-14,40,-92,-41.5],d=(l-c)*(u-h)/1500,f=(g,x,m)=>{for(let p=0;p<g*d*n;p++){let w=s(c,l,t()),_=s(h,u,t());if(Cn(w,_).d>x)continue;let y=1-r(.4,.95,Rn(w,_));t()>y||m(w,_,i.dist(w,_),y)}};f(112e3,17,(g,x,m,p)=>{if(m<-.12||o(g,x))return;let w=i.maskAt(g,x,3),_=Math.exp(-Math.max(m,0)*.45),v=a(g*.5+2,x*.5)*.5+.5;t()>w*(.2+1.1*_)*(.35+v)||e("grass",g,x,s(.4,.95,t())*s(.5,.95,r(-.1,.9,m))*(.75+.5*v)*s(1.25,1,p),.3)}),f(56e3,17,(g,x,m)=>{if(m<.28||o(g,x))return;let p=a(g*.38-4,x*.38+9),w=i.maskAt(g,x,3);t()>r(-.55,.25,p)*r(.15,1,m)*(.35+.65*w)*.95||e("herb",g,x,s(.4,.92,t()**1.4),.5)}),f(1500,16,(g,x,m)=>{m<1||o(g,x)||t()>r(.02,.4,a(g*.3+20,x*.3))*.9||e("fern",g,x,s(.55,1.05,t()),.3)}),f(5200,15,(g,x,m)=>{m<.15||m>5.5||o(g,x)||t()>r(.12,.5,a(g*.55+40,x*.55-3))||e("flower",g,x,s(.55,1.05,t()),.35)}),f(3e4,15,(g,x,m)=>{let p=i.maskAt(g,x,1),w=m<-.3;t()>(w?.035:.1+.9*p)||e("leaf",g,x,s(.55,1.05,t()),.7,.012)})}function Hu(i,t){let[e,n]=Je(i,t),s=Rn(e,n),r=Cn(e,n);return s>.97?r.d>5||r.s>=qi-1:s>.55&&Ou(e,n)<s-.15&&r.d>7}var Gu=`//SKYF
float sH(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float sN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sH(i),sH(i+vec2(1,0)),f.x),mix(sH(i+vec2(0,1)),sH(i+vec2(1,1)),f.x),f.y); }
vec3 sSky(vec3 d,vec3 s){ float m=pow(max(dot(d,s),0.),6.); vec3 c=mix(vec3(1.45,1.62,1.45),vec3(.62,1.02,1.62),smoothstep(.02,.75,d.y)); float n=sN(d.xz/(d.y+.25)*2.)*.6+sN(d.xz/(d.y+.25)*5.)*.4; c=mix(c,vec3(2.1,2.12,2.05),smoothstep(.45,.8,n)*.6); c+=vec3(1.6,1.35,.8)*m; if(d.y<.02) c=mix(c,vec3(.40,.54,.33),smoothstep(.02,-.05,d.y)); return c; }
vec3 sVeil(vec3 c){ float L=length(gV); if(sReveal>=1.||L<.01) return c; vec3 v=gV/L; vec2 w=v.x*vec2(-sD.y,sD.x)-v.z*sD; vec3 d=vec3(w.x,v.y,w.y),s=normalize(vec3(.4,.8,-.45)); float k=1.-sReveal;
 float f=1.-exp(-max(L-14.,0.)*.0085),m=pow(max(dot(d,s)*.5+.5,0.),5.); vec3 a=mix(vec3(.52,.70,.36),vec3(1.05,1.18,.66),m); a=mix(a,vec3(.80,.95,.98),smoothstep(.12,.55,d.y)*.6); c=mix(c,a,f*.60*k*step(L,9e4));
 return mix(c,sSky(d,s),k*smoothstep(60.,130.,L)); }
`;var Zo={name:"王道の森 v1",seed:20261222,start:{x:0,z:0,yaw:0,pitch:-.85,fov:50,eye:1.6},paths:[[[.3,13,1.1],[.1,8,1.15],[0,3,1.25],[-.05,-2,1.28],[-.2,-5,1.22],[-.1,-8,1.05],[.75,-11.5,.98],[1.5,-15,1.1]],[[1.5,-15,1.05],[.1,-18,.8],[-1.7,-20.6,.72],[-3.1,-24,.7],[-3.6,-28,.75],[-2.6,-34,.8],[-.4,-41,.85],[2,-48,.9]],[[1.5,-15,1.05],[3.6,-18,.9],[5.9,-21.2,.85],[8.2,-24.6,.85],[9.4,-28.5,.9],[8.8,-34,.9],[6.4,-41,.9],[5,-48,.9]]],ports:[{id:"south",x:.3,z:13,yaw:180},{id:"north-left",x:2,z:-48,yaw:-15},{id:"north-right",x:5,z:-48,yaw:12}],walk:{margin:2.6,zMin:-40,zMax:9},profile:[[14,.1],[2,0],[-6,0],[-12,0],[-17,.06],[-24,.42],[-32,.82],[-48,1.3],[-90,4.5]],mounds:[[-5.4,-6.8,3.2,.78],[-10,-5,5,1.2],[-4,-3.4,2,.16],[-5.5,-13,4.5,.34],[4.9,-7.8,3,.26],[7.5,-4.5,4,.7],[9.3,-19,5,.8],[2,-23.2,3.3,.62],[3.4,-2.6,2.2,.28],[-12,-20,7,1],[15,-10,7,1]],trees:[["beech_giant",-4.05,-6.6,0,1,.05],["oak_giant",4.85,-7.6,0,1,.05],["beech_twin",-4.75,-13,0,1,.05],["pine0",-2.35,-16,.4,.98,.03],["pine1",-3.75,-20,1.9,1.05,.03],["pine1",-5.1,-18.4,3.6,1,.03],["young1",-6.3,-27.3,.8,1.1,.03],["oak_arch",1.75,-24,0,1,.05],["oak_lean",8.75,-19,0,1,.05],["young0",-6.6,-15.5,1,.95,.03],["young2",-8,-11.6,2.2,1,.03],["young1",-9.4,-14,.3,1,.03],["young2",-6.9,-20.2,4.1,.95,.03],["beech_twin",-9.6,-18.8,2.4,.9,.05],["young0",-8.8,-24,5,1.1,.03],["oak_lean",14,-23.5,2.6,.92,.05],["young0",12.6,-14.8,4.4,1.05,.03],["oak_arch",11.4,-9.5,2.9,.9,.05],["young2",14.8,-31.5,.5,1,.03],["oak_lean",11.8,-36,1.2,.95,.05],["oak_arch",-7.4,-33.5,.4,.9,.05],["beech_twin",-3.9,4.4,.6,1,.05],["oak_lean",5.1,3.6,3.4,.95,.05],["young0",3.4,9.5,1,1,.03],["young2",-3.5,11.5,2,1,.03]],shrubs:[["sapling2",4.35,-5.9,.2,.85],["sapling0",6.6,-5.6,2.2,.72],["sapling1",7.6,-6.4,3,1],["sapling0",-6.2,-9.6,1.1,.8],["sapling2",-4.4,-11.4,.4,.5],["sapling0",-5.9,-14.9,2.6,.8],["sapling1",-6,-11.9,4,.95],["sapling2",-2.95,-8.9,.5,.42],["sapling0",-5.4,-4.7,1.5,.7],["sapling1",7.9,-10.6,5,1],["sapling1",11.2,-17.4,2,1],["sapling0",-5,-22.5,1,1],["sapling1",-6.6,-25,3,1.1],["sapling1",-7.3,-16.8,5.5,1],["sapling0",6.9,-8.2,4.4,.8]],rocks:[["rock0",-3.15,-4.1,.5,.84,.3,.95,1],["rock1",-1.82,-6.35,1.8,.4,.3,.9,.8],["rock2",2.75,-7,2.4,.72,.34,.85,.75],["rock1",3.75,-8.35,.7,.36,.3,.9,.7],["rock0",2.22,-4.12,3.6,.56,.34,.82,.95],["rock1",3.55,-4.7,1,.56,.3,.85,.95],["rock1",.4,-21.9,2.9,1.12,.28,.85,.9],["rock2",1.75,-21.4,.2,.42,.3,.7,.6],["rock1",1.1,-3.25,1.1,.15,.45,.6,0],["rock1",.32,-5.75,2.1,.24,.72,.5,0],["rock1",-.95,-4.35,4,.16,.7,.5,0],["rock0",-7.6,-9,2,.7,.3,.8,1],["rock2",9.9,-13.8,1,.8,.35,.8,.9],["rock0",-2.6,5.6,1,.6,.35,.8,.9],["rock2",3,1.2,2,.42,.4,.8,.8],["rock1",6.8,-27.4,2,.75,.35,.8,.8],["rock0",-5.4,-28.5,2,.8,.35,.8,.9]],logs:[["deadwood",3.05,-4.75,.16,1,.02]],ferns:[[-2.15,-3.05,.86,0],[-2.75,-3.3,.9,1.1],[-1.75,-4.45,.72,2],[-2.35,-5.1,.85,3.3],[-1.75,-5.6,.62,.7],[-3.2,-2.7,.9,4],[3.3,-5.9,.85,.3],[3.9,-5.9,.8,2.5],[-3.5,-5.4,.8,1.5],[-5.2,-8.6,.9,1],[6,-10,.9,2],[-4.2,-10.6,.8,2],[2.6,-9.9,.7,4],[-2.6,-1.2,.9,2],[2.5,-.6,.8,1]],clearings:[[8.5,-36,6.5],[5.5,-45,6.5]],sunspots:[[.25,-5.9,.85,.5],[-1,-4.75,.62,.3],[.55,-4.15,.55,.26],[1.15,-3.95,.4,.2],[-.32,-3.75,.45,.17],[.35,-3.15,.5,.16],[-.55,-4.4,.3,.13],[-.3,-7,.7,.5],[.6,-8.4,.75,.7],[.4,-10.4,.7,.5],[1.4,-12.6,1,.9],[1.3,-15.2,1.7,.9],[3.4,-17.4,1.4,1],[-.4,-18.2,1.2,.9],[2,-18.6,1.8,1.2],[5.8,-20.8,1.5,1.2],[3.2,-21,2,1.4],[-1.7,-8.9,1.4,1],[-2,-7.2,.8,.6],[2,-9.3,1,.9],[2.3,-5.9,.7,.5],[2.9,-12.4,1.4,1.2],[8.5,-25,2,2],[6.5,-24,2.4,1.6],[0,-.8,.6,.5],[.5,2.4,.8,.6],[-.4,6,.8,.8],[-3.2,-24.5,1.2,1.4],[4.6,-14.2,1.4,1.2],[-2.4,-4.3,.6,.4],[-3.7,-6,.9,.5],[-3.3,-6.3,.45,.5,1.9],[-3.35,-6.2,.5,.4,3.3],[4,-7.2,.5,.6,2.3],[4.1,-7,.4,.5,1.1],[-1.9,-6.6,.7,.4,4],[1,-23.2,.8,.6,2.6],[.4,-21.6,.9,.5,1.6],[-2.3,-3.3,.6,.4,.8],[-3,-3.8,.5,.3,1.1],[2.75,-6.8,.5,.4,.7],[2.3,-4,.4,.3,.6],[-4.2,-12.6,.4,.5,2.5],[3.4,-7,.6,.5,3.9]],windows:[[.3,4.3,-7.2,2.4,.42],[2.3,4.2,-9.5,2.2,.55],[-1.9,3.9,-9,2.2,.55],[-3,3.2,-14.5,2.4,.5],[.6,5.5,-13,2.6,.55]],beams:[[-.35,2.9,-11.9,.5,5.2,1],[-.95,2.7,-12.3,.22,4.6,.55],[3,1.6,-18.2,.5,6.5,.5],[-2.2,1.6,-21.5,.55,6.5,.5],[7.6,1.5,-24,.6,7,.45],[-1.4,.8,-7.6,.3,4.2,.16]]},Yo=i=>document.getElementById(i).textContent.trim();function sv(i){let t=atob(i),e=new Uint8Array(t.length);for(let n=0;n<e.length;n++)e[n]=t.charCodeAt(n);return e.buffer}var Wu=async i=>new Response(new Blob([sv(Yo(i))]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();async function rv(i,t){let e=new Image;e.src="data:image/webp;base64,"+Yo(i),await e.decode();let n=t||1,s=document.createElement("canvas");s.width=e.width*n,s.height=e.height*n;let r=s.getContext("2d",{willReadFrequently:!0});return r.drawImage(e,0,0,s.width,s.height),r.getImageData(0,0,s.width,s.height)}function Wo(i,t,e,n){let s=i.width,r=new rs(new Uint8Array(i.data.buffer),s,s,t);return r.wrapS=r.wrapT=pi,r.magFilter=ye,r.minFilter=Tn,r.generateMipmaps=!0,r.anisotropy=n,e&&(r.colorSpace=Ye),r.needsUpdate=!0,r}async function Yu(i,t,e){let n=i?.5:1,[s,r,a,o,c,l,h]=await Promise.all(["leaf_c","leaf_n","leaf_a","gnd_c","gnd_n","bark_c","bark_n"].map(_=>rv(_,n)));e?.("葉と樹皮をひろげています");for(let _=0;_<a.data.length;_+=4)s.data[_+3]=a.data[_];let u=(_,v)=>{let y=new wn(new Uint8Array(_.data.buffer),_.width,_.height);return y.magFilter=ye,y.minFilter=Tn,y.generateMipmaps=!0,y.anisotropy=Math.min(t,4),v&&(y.colorSpace=Ye),y.needsUpdate=!0,y},d=await Wu("trees_bin"),f=JSON.parse(Yo("trees_json")),g=await Wu("rocks_bin"),x=JSON.parse(Yo("rocks_json")),m=(_,[v,y],E)=>new _(E,v,y),p={},w={};for(let _ in f){let v=f[_],y=v.i32?Uint32Array:Uint16Array,E=[v.i0,v.i1].map(b=>{let R=new ue;return R.setIndex(new te(m(y,b,d),1)),R}),A=new te(m(Int16Array,v.p,d),3),P=new te(m(Int8Array,v.n,d),4,!0),S=new te(m(Int16Array,v.uv,d),3);A.gpuType=S.gpuType=tn,E.forEach(b=>{b.setAttribute("position",A),b.setAttribute("nw",P),b.setAttribute("uv3",S),b.boundingSphere=new rn(new G,1e6)}),p[_]={name:_,geo:E,scale:v.ps,h:v.h,r:v.r,ns:v.ns,ss:v.ss,sp:m(Int16Array,v.sp,d),sq:m(Int8Array,v.sq,d),sa:m(Uint8Array,v.sa,d)}}for(let _ in x){let v=x[_],y=new ue;y.setIndex(new te(m(Uint16Array,v.i,g),1)),y.setAttribute("position",new te(m(Int16Array,v.p,g),3)),y.setAttribute("nw",new te(m(Int8Array,v.n,g),4,!0)),y.boundingSphere=new rn(new G,1e6),w[_]={geo:y,scale:v.ps}}return{leafC:u(s,!0),leafN:u(r,!1),gndC:Wo(o,5,!0,t),gndN:Wo(c,5,!1,t),barkC:Wo(l,4,!0,t),barkN:Wo(h,4,!1,t),parts:p,rocks:w}}var Xo=i=>()=>{i|=0,i=i+1831565813|0;let t=Math.imul(i^i>>>15,1|i);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296},Yi=(i,t=0,e=1)=>i<t?t:i>e?e:i,Le=(i,t,e)=>(e=Yi((e-i)/(t-i)),e*e*(3-2*e)),ae=(i,t,e)=>i+(t-i)*e,qo=(i,t)=>{let e=Math.imul(i,374761393)+Math.imul(t,668265263)|0;return e=Math.imul(e^e>>>13,1274126177),((e^e>>>16)>>>0)/4294967295},Rc=(i,t)=>{let e=Math.floor(i),n=Math.floor(t),s=i-e,r=t-n;return s=s*s*(3-2*s),r=r*r*(3-2*r),ae(ae(qo(e,n),qo(e+1,n),s),ae(qo(e,n+1),qo(e+1,n+1),s),r)*2-1},gn=(i,t)=>Rc(i,t)*.55+Rc(i*2.1+9,t*2.1)*.3+Rc(i*4.3,t*4.3+5)*.15;function av(i){let t=[];for(let[I,N]of i.paths.entries()){let O=new _i(N.map(B=>new G(B[0],B[2],B[1])),!1,"centripetal"),X=O.getPoints(N.length*7);for(let B=0;B<X.length-1;B++)t.push([X[B].x,X[B].z,X[B].y,X[B+1].x,X[B+1].z,X[B+1].y]),t[t.length-1].o=I<3}let e=(I,N)=>{let O=1e9;for(let X of t){let B=X[3]-X[0],Q=X[4]-X[1],j=I-X[0],st=N-X[1],pt=Yi((j*B+st*Q)/(B*B+Q*Q)),Rt=Math.hypot(j-B*pt,st-Q*pt)-ae(X[2],X[5],pt);Rt<O&&(O=Rt)}return O},n=I=>{let N=i.profile;if(I>=N[0][0])return N[0][1];for(let O=0;O<N.length-1;O++)if(I>=N[O+1][0]){let X=(I-N[O][0])/(N[O+1][0]-N[O][0]);return ae(N[O][1],N[O+1][1],X*X*(3-2*X)*.5+X*.5)}return N[N.length-1][1]},s=(I,N,O)=>{let X=0;for(let j of i.mounds){let st=Math.hypot(I-j[0],N-j[1])/j[2];st<2.2&&(X+=j[3]*Math.exp(-st*st*1.1))}let B=Le(-.25,3.2,O),Q=Math.max(0,Math.hypot(I,N+16)-42);return n(N)+X*Le(-.1,2.4,O)+B*(.16+.2*gn(I*.16,N*.16))+gn(I*.55,N*.55)*.1*Le(-.4,1.4,O)+gn(I*1.3+7,N*1.1)*.028-.07*(1-Le(-.9,.35,O))+Q*Q*.0035};Vo("f",(I,N)=>s(I,N,e(I,N)));let r=(I,N,O)=>Fu(I,N,s(I,N,O)),a=new Float32Array(401*401);{let I=t.splice(0);t.push(...I.filter(N=>N.o));for(let N=0;N<401;N++)for(let O=0;O<401;O++)a[N*401+O]=e(-40+O*.2,-62+N*.2);t.length=0,t.push(...I)}let o=(I,N)=>{if(!(I>-40&&I<39.8&&N>-62&&N<17.8))return 30;let O=(I+40)/.2,X=(N+62)/.2,B=Math.floor(O),Q=Math.floor(X),j=O-B,st=X-Q,pt=Q*401+B;return ae(ae(a[pt],a[pt+1],j),ae(a[pt+401],a[pt+402],j),st)},c=-40,l=-100,h=.2,u=501,d=591,f=new Float32Array(u*d),g=new Float32Array(u*d);for(let I=0;I<d;I++)for(let N=0;N<u;N++){let O=c+N*h,X=l+I*h,B=e(O,X);g[I*u+N]=B,f[I*u+N]=r(O,X,B)}let x=(I,N,O)=>{let X=(N-c)/h,B=(O-l)/h,Q=Math.floor(X),j=Math.floor(B),st=X-Q,pt=B-j,Rt=j*u+Q;return ae(ae(I[Rt],I[Rt+1],st),ae(I[Rt+u],I[Rt+u+1],st),pt)},m=(I,N)=>I>c&&I<c+h*(u-2)&&N>l&&N<l+h*(d-2),p=(I,N)=>m(I,N)?x(f,I,N):r(I,N,30),w=(I,N)=>m(I,N)?x(g,I,N):30,_=(I,N,O=new G)=>O.set(p(I-.25,N)-p(I+.25,N),.5,p(I,N-.25)-p(I,N+.25)).normalize(),v=80/1024,y=1280,E=1514,A=-40,P=-62-490*v,S=new Uint8Array(y*E*4),b=[...i.trees];for(let I=0;I<E;I++)for(let N=0;N<y;N++){let O=A+(N+.5)*v,X=P+(I+.5)*v,B=w(O,X),Q=gn(O*.9,X*.9),j=gn(O*.28+3,X*.28),st=gn(O*2.6,X*2.6+8),pt=1-Le(-.34,.22,B+Q*.34+st*.16),Rt=0;for(let gt of b){let Nt=Math.hypot(O-gt[1],X-gt[2]);Nt<3&&(Rt=Math.max(Rt,1-Nt/3))}let Pt=Le(-.45,.1,B+st*.3)*(1-Le(.35,1.25,B+Q*.7))*.95+Le(.12,.7,j+Rt*.55)*Le(.3,1.2,B)*.75;Pt=Yi(Pt);let kt=Yi(Le(.2,.8,Rt+Q*.3)*.9*Le(0,.6,B)),J=Yi(Le(0,.55,B+Q*.3+st*.12)*(1-.55*Pt)*(1-.35*Rt)),nt=(I*y+N)*4;S[nt]=pt*255,S[nt+1]=Pt*255,S[nt+2]=kt*255,S[nt+3]=J*255}let R=(I,N,O)=>{let X=Math.floor((I-A)/v),B=Math.floor((N-P)/v);return X<0||B<0||X>=y||B>=E?O===3?.8:O===1?.4:0:S[(B*y+X)*4+O]/255},L=new wn(S,y,E);L.magFilter=ye,L.minFilter=Tn,L.generateMipmaps=!0,L.needsUpdate=!0;let D=I=>{let N=new Float32Array((I+1)**2*3),O=new Float32Array((I+1)**2*3),X=new Uint32Array(I*I*6),B=pt=>88*(.23*pt+.77*pt*pt*pt),Q=new G,j=0;for(let pt=0;pt<=I;pt++)for(let Rt=0;Rt<=I;Rt++){let Pt=B(Rt/I*2-1),kt=-9+B(pt/I*2-1);N[j]=Pt,N[j+1]=p(Pt,kt),N[j+2]=kt,_(Pt,kt,Q),O[j]=Q.x,O[j+1]=Q.y,O[j+2]=Q.z,j+=3}j=0;for(let pt=0;pt<I;pt++)for(let Rt=0;Rt<I;Rt++){let Pt=pt*(I+1)+Rt;X[j++]=Pt,X[j++]=Pt+I+1,X[j++]=Pt+1,X[j++]=Pt+1,X[j++]=Pt+I+1,X[j++]=Pt+I+2}let st=new ue;return st.setAttribute("position",new te(N,3)),st.setAttribute("normal",new te(O,3)),st.setIndex(new te(X,1)),st};return{height:p,dist:w,dist0:o,normal:_,maskAt:R,tex:L,rect:new re(A,P,y*v,E*v),mesh:D,segs:t}}function ov(i,t,e,n,s=[-40,-1,-60,80,24,80],r=[80,24,80]){let[a,o,c,l,h,u]=s,[d,f,g]=r,x=new Float32Array(d*f*g),m=l/d,p=h/f,w=u/g,_=m*p*w;for(let D=0;D<t;D++){let I=D*4,N=Math.floor((i[I]-a)/m),O=Math.floor((i[I+1]-o)/p),X=Math.floor((i[I+2]-c)/w);N>=0&&O>=0&&X>=0&&N<d&&O<f&&X<g&&(x[(X*f+O)*d+N]+=i[I+3]**2*.46*.5/_)}let v=[[0,1,0]];for(let D=0;D<7;D++){let I=D/7*6.283;v.push([Math.cos(I)*.6,.8,Math.sin(I)*.6])}for(let D=0;D<6;D++){let I=D/6*6.283+.4;v.push([Math.cos(I)*.9,.42,Math.sin(I)*.9])}let y=v.map(D=>D[1]+.15),E=y.reduce((D,I)=>D+I),A=new Uint8Array(d*f*g*4),P=new Float32Array(d*g);for(let D=0;D<g;D++)for(let I=0;I<d;I++)P[D*d+I]=n.height(a+(I+.5)*m,c+(D+.5)*w);let S=(D,I,N,O,X)=>{let B=0,Q=D+.5,j=I+.5,st=N+.5,pt=O[0]/m*X,Rt=O[1]/p*X,Pt=O[2]/w*X;Q+=pt*.4,j+=Rt*.4,st+=Pt*.4;for(let kt=0;kt<26;kt++){let J=Q|0,nt=j|0,gt=st|0;if(nt>=f||Q<0||st<0||J>=d||gt>=g||(B+=x[(gt*f+nt)*d+J],B*X>5))break;Q+=pt,j+=Rt,st+=Pt}return Math.exp(-B*X)},b=[e.x,e.y,e.z],R=0;for(let D=0;D<g;D++)for(let I=0;I<f;I++)for(let N=0;N<d;N++,R+=4){if(o+(I+1)*p<P[D*d+N]-.8){A[R]=30;continue}let X=0;for(let B=0;B<v.length;B++)X+=y[B]*S(N,I,D,v[B],1);A[R]=X/E*255,A[R+1]=S(N,I,D,b,1)*255,A[R+2]=Math.min(1,x[(D*f+I)*d+N]*1.2)*255,A[R+3]=255}for(let D=0;D<g;D++)for(let I=0;I<d;I++)for(let N=f-2;N>=0;N--){let O=((D*f+N)*d+I)*4;if(A[O+3]===0){let X=((D*f+N+1)*d+I)*4;for(let B=0;B<4;B++)A[O+B]=A[X+B]}}let L=new Vs(A,d,f,g);return L.format=Be,L.minFilter=L.magFilter=ye,L.unpackAlignment=1,L.needsUpdate=!0,{tex:L,min:new G(a,o,c),size:new G(l,h,u)}}var de={uSun:{value:new G(.4,.8,-.45).normalize()},uSunC:{value:new ee(5.6,4.75,3.35)},uAmb:{value:2.35},uM0:{value:new Wt},uM1:{value:new Wt},tS0:{value:null},tS1:{value:null},tVol:{value:null},uVMin:{value:new G},uVSize:{value:new G(1,1,1)},uTime:{value:0},uWind:{value:1},tLeafC:{value:null},tLeafN:{value:null},tGC:{value:null},tGN:{value:null},tBC:{value:null},tBN:{value:null},tMask:{value:null},uRect:{value:new re},uCut:{value:60},...Me},xs=`
precision highp float; precision highp sampler2DShadow; precision highp sampler3D; precision highp sampler2DArray;
${Go}uniform vec3 uSun,uSunC,uVMin,uVSize; uniform float uAmb,uTime,uWind; uniform mat4 uM0,uM1; uniform sampler2DShadow tS0,tS1; uniform sampler3D tVol;
out vec4 oC;
vec3 swayS(vec3 P){ return P+uWind*vec3(sin(uTime*.9+P.x*.35+P.z*.2),0.,cos(uTime*.75+P.z*.33))*.022; }
float shT(vec3 P,float r){ // 木漏れ日。静止した影の地図を、風のぶんだけ揺らして読む
  P=swayS(P); vec3 a=(uM0*vec4(P,1.)).xyz; vec2 e=abs(a.xy-.5);
  if(max(e.x,e.y)<.485){ float s=0.; float k=r/float(SM_W);
#if SH_TAPS>4
    s+=texture(tS0,vec3(a.xy,a.z)); s+=texture(tS0,vec3(a.xy+vec2(.74,.28)*k,a.z)); s+=texture(tS0,vec3(a.xy+vec2(-.66,.48)*k,a.z)); s+=texture(tS0,vec3(a.xy+vec2(-.32,-.80)*k,a.z)); s+=texture(tS0,vec3(a.xy+vec2(.45,-.62)*k,a.z)); s+=texture(tS0,vec3(a.xy+vec2(.10,.93)*k,a.z)); s+=texture(tS0,vec3(a.xy+vec2(-.95,-.18)*k,a.z)); s+=texture(tS0,vec3(a.xy+vec2(.98,-.25)*k,a.z)); return s*.125;
#else
    s+=texture(tS0,vec3(a.xy+vec2(.6,.25)*k,a.z)); s+=texture(tS0,vec3(a.xy+vec2(-.55,.5)*k,a.z)); s+=texture(tS0,vec3(a.xy+vec2(-.05,-.7)*k,a.z)); return s*.3333;
#endif
  }
  a=(uM1*vec4(P,1.)).xyz; e=abs(a.xy-.5); if(max(e.x,e.y)>.49) return .55; float k=.18/160.;
  return (texture(tS1,vec3(a.xy+vec2(k,k*.4),a.z))+texture(tS1,vec3(a.xy+vec2(-k,k*.5),a.z))+texture(tS1,vec3(a.xy+vec2(0.,-k),a.z)))/3.;
}
vec4 vol(vec3 P){ return texture(tVol,(P-uVMin)/uVSize); }
vec3 ambient(vec3 N,vec4 v){ float up=N.y*.5+.5, s=v.r; s=.10+.90*s;
  vec3 sky=vec3(.60,.74,.80)*s*mix(.55,1.05,up), leaf=vec3(.36,.43,.17)*(.34+.95*s)*mix(1.05,.75,up), gr=vec3(.46,.34,.20)*(1.-up)*(.12+.55*s);
  return uAmb*(sky*.85+leaf*.80+gr*.7)*(.94+.34*dot(N,normalize(vec3(uSun.x,.15,uSun.z)))); }
vec3 air(vec3 c,vec3 P){ vec3 V=P-cameraPosition; float d=length(V); V/=d; float f=1.-exp(-max(d-14.,0.)*.0085); float m=pow(max(dot(V,uSun)*.5+.5,0.),5.);
  vec3 a=mix(vec3(.52,.70,.36),vec3(1.05,1.18,.66),m); a=mix(a,vec3(.80,.95,.98),smoothstep(.12,.55,V.y)*.6); a=mix(vec3(.36,.52,.62),a,sFx); return mix(c,a,f*mix(.34,.60,sFx)); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float n3(vec3 p){ float a=n2(p.xy*1.0+p.z*.71),b=n2(vec2(p.z*.9-p.y*.45,p.x*.8+p.y*.63)+7.3),c=n2(vec2(p.x+p.z,p.y-p.x*.6)*2.3+3.1),d=n2(vec2(p.z-p.x*.7,p.y+p.z*.5)*4.9); return a*.32+b*.30+c*.22+d*.16; }
vec3 leafLight(vec3 a,vec3 N,vec3 V,vec3 P,float r,float ao,float thin){ // V: 目へ向かう向き
  vec4 v=vol(P); float s=shT(P+uSun*.05,r); s=mix(s,v.g,.12); float d=dot(N,uSun);
  vec3 c=a*uSunC*s*(max(d,0.)*.62+.06);
  float ph=.62+1.15*pow(max(dot(-V,uSun),0.),4.);
  c+=a*vec3(1.28,1.18,.44)*uSunC*s*(max(-d,0.)*.74+.30)*ph*thin;
  vec3 H=normalize(uSun+V); c+=uSunC*s*pow(max(abs(dot(N,H)),0.),28.)*.045*step(0.,d+.2);
  // 周りの葉を抜けてくる柔らかい緑
  c+=a*ambient(N,v)*ao*1.02+a*vec3(.95,1.05,.42)*v.g*1.55*ao*thin; if(sOn>.5) c*=mix(vec3(1.),vec3(.45,.40,.50),max(1.-sFx,smoothstep(.08,.65,sBw(P.xz))*sVeg)); return c; }
`,Pc=`
vec3 pert(vec3 N,vec3 P,vec2 uv,vec2 n,float k){ vec3 a=dFdx(P),b=dFdy(P); vec2 c=dFdx(uv),d=dFdy(uv); vec3 q=cross(b,N),p=cross(N,a); vec3 T=q*c.x+p*d.x,B=q*c.y+p*d.y; float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); return normalize(N+(T*n.x+B*n.y)*m*k); }
`,Xu=`uniform float uTime,uWind;
vec3 windV(vec3 P,float f,float r){ float g=sin(uTime*.55+P.x*.12+P.z*.09)*.5+.5; return uWind*f*(.35+.65*g)*vec3(sin(uTime*1.7+r*6.3+P.x*.8),sin(uTime*2.3+r*9.+P.z)*.5,cos(uTime*1.45+r*4.+P.z*.7)); }
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
`;function lv(i){let t={SH_TAPS:i.lite?3:8,SM_W:"44.0"},e=(v,y,E={})=>{let{uniforms:A,defines:P,...S}=E;return new Re({glslVersion:An,vertexShader:v,fragmentShader:y,uniforms:{...de,...A||{}},defines:{...t,...P||{}},...S})},n=`in vec4 nw; in vec3 uv3; out vec3 vP,vN,vU; out float vW,vY; out float vS; uniform float uPS;
    void main(){ mat4 M=modelMatrix;
    #ifdef USE_INSTANCING
      M=M*instanceMatrix;
    #endif
      vec4 w=M*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(M)*nw.xyz); vW=nw.w; vU=uv3/1500.; vY=position.y*uPS; vS=length(vec2(M[0][0],M[2][0])); gl_Position=projectionMatrix*viewMatrix*w; }`,s=(v,y,E,A,P)=>e(n,xs+Pc+`in vec3 vP,vN,vU; in float vW,vY; in float vS; uniform sampler2DArray tBC,tBN,tGC,tGN; uniform float uLay,uTile,uMoss; uniform vec3 uTint;
    void main(){ vec3 N0=normalize(vN),V=normalize(cameraPosition-vP); vec2 a=vec2(vU.x,-vU.z)/uTile,b=vec2(vU.y,-vU.z)/uTile+.37; float w=smoothstep(.36,.64,vW);
      vec3 ca=texture(tBC,vec3(a,uLay)).rgb,cb=texture(tBC,vec3(b,uLay)).rgb; vec3 na=texture(tBN,vec3(a,uLay)).xyz,nb=texture(tBN,vec3(b,uLay)).xyz;
      vec3 c=mix(ca,cb,w); float ao=mix(na.z,nb.z,w); vec2 a2=vec2(a.x,-a.y),b2=vec2(b.x,-b.y); float K=uLay==1.?.9:1.5;
      vec3 N=normalize(mix(pert(N0,vP,a2,na.xy*2.-1.,K),pert(N0,vP,b2,nb.xy*2.-1.,K),w));
      float n=n3(vP*1.15); float big=n2(vec2(vU.x+vU.y,vU.z*.45)*1.3);
      c*=uTint*(.78+.44*big); if(uLay==0.) c*=mix(.72,1.12,ao);
      float shade=.5-.5*dot(N0,normalize(vec3(uSun.x,0.,uSun.z))); // 日の当たりにくい面ほど苔
      float m=uMoss*(smoothstep(1.35,.05,vY+(.5-n)*3.2-N0.y*.9)+smoothstep(.52,.72,n+N0.y*.40+shade*.10-vY*.028)*.8); m=smoothstep(.32,.70,m+(ao-.6)*-.35);
      vec3 mn=vec3(.5); if(m>.004){ vec3 tw=pow(abs(N0),vec3(4.)); tw/=tw.x+tw.y+tw.z; vec3 q=vP/.62; vec3 mc=textureGrad(tGC,vec3(q.zy,3.),dFdx(q.zy),dFdy(q.zy)).rgb*tw.x+textureGrad(tGC,vec3(q.xz,3.),dFdx(q.xz),dFdy(q.xz)).rgb*tw.y+textureGrad(tGC,vec3(q.xy,3.),dFdx(q.xy),dFdy(q.xy)).rgb*tw.z; vec3 A=textureGrad(tGN,vec3(q.zy,3.),dFdx(q.zy),dFdy(q.zy)).xyz,Bm=textureGrad(tGN,vec3(q.xz,3.),dFdx(q.xz),dFdy(q.xz)).xyz,D=textureGrad(tGN,vec3(q.xy,3.),dFdx(q.xy),dFdy(q.xy)).xyz; mn.z=A.z*tw.x+Bm.z*tw.y+D.z*tw.z; A=A*2.-1.; Bm=Bm*2.-1.; D=D*2.-1.; c=mix(c,mc*mix(.62,1.1,n),m); N=normalize(mix(N,N0+vec3(0.,-A.y,A.x)*tw.x+vec3(Bm.x,0.,-Bm.y)*tw.y+vec3(D.x,-D.y,0.)*tw.z,m)); } ao=mix(ao,.55+.5*mn.z,m);
      vec4 v=vol(vP+N0*.35); float s=shT(vP+N0*.05,.07); float g=smoothstep(-.12,.55,vY); 
      vec3 L=uSunC*s*max(dot(N,uSun),0.)*smoothstep(-.05,.15,dot(N0,uSun)); vec3 H=normalize(uSun+V); 
      vec3 col=c*L+c*ambient(N,v)*mix(.55,1.,g)*mix(.45,1.1,ao); col+=c*vec3(.9,1.,.45)*v.g*.22*ao; col+=uSunC*s*pow(max(dot(N,H),0.),14.)*.018*(1.-m);
      col+=ambient(N,v)*pow(1.-max(dot(N0,V),0.),4.)*.05;
      oC=vec4(air(col,vP),1.); }`,{uniforms:{uLay:{value:v},uTile:{value:y},uTint:{value:new ee(...E)},uMoss:{value:A},uPS:{value:P}}}),r=v=>`in vec4 aP,aQ,aM; out vec2 vUv; ${v?"":"out vec3 vP,vN,vT,vB; out vec3 vM;"} uniform float uLS; ${Xu}
    void main(){ float r=aM.z; float c2=position.z; vec3 q=vec3(position.x*(1.+.0*r),position.y,0.); float sg=r>.5?1.:-1.; float cr=.16+.20*fract(r*7.);
      q.z=-cr*q.y*q.y+.05*sg*sin(q.y*5.)-abs(q.x)*abs(q.x)*.7; vec3 n=normalize(vec3(1.4*q.x,2.*cr*q.y,1.)),t=vec3(1.,0.,0.);
      if(c2>.5){ float a=1.15+.5*r; float C=cos(a),S=sin(a); q=vec3(q.x*C+q.z*S,q.y*.92,-q.x*S+q.z*C); n=vec3(n.x*C+n.z*S,n.y,-n.x*S+n.z*C); t=vec3(C,0.,-S); }
      float s=aP.w*uLS; vec4 Q=normalize(aQ); vec3 w=aP.xyz+qrot(Q,q*s); w+=windV(aP.xyz,.022*(.4+position.y*s*1.6),r);
      float cell=floor(aM.x*255.+.5); if(cell<8.) cell=floor(cell/4.)*4.+mod(cell+c2*2.+floor(r*3.99),4.); else if(cell<10.) cell=8.+mod(cell+c2,2.);
      float fx=fract(r*3.+c2*.5)>.5?1.:-1.; vec2 u=vec2(position.x*fx+.5,position.y); vUv=(vec2(mod(cell,4.),floor(cell/4.))+vec2(u.x,1.-u.y)*.985+.0075)*.25;
      ${v?"":"vP=w; vN=qrot(Q,n); vT=qrot(Q,t)*fx; vB=qrot(Q,vec3(0.,1.,0.)); vM=vec3(aM.y,r,aM.w+(aM.x*255.>7.5&&aM.x*255.<9.5?1.:0.));"}
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,a="float aEdge(float a,vec2 uv){ vec2 t=uv*2048.*TS; vec2 dx=dFdx(t),dy=dFdy(t); float l=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); a*=1.+l*LB; return clamp((a-.42)/max(fwidth(a),.0001)+.5,0.,1.); }",o=i.lite?"0.5":"1.0",c=e(r(0),xs+a+`in vec2 vUv; in vec3 vP,vN,vT,vB,vM; uniform sampler2D tLeafC,tLeafN;
    void main(){ vec4 t=texture(tLeafC,vUv); float a=aEdge(t.a,vUv); vec3 V=normalize(cameraPosition-vP); vec3 fn=normalize(vN); a*=smoothstep(.03,.22,abs(dot(fn,V))); if(a<.03) discard;
      vec3 q=texture(tLeafN,vUv).xyz*2.-1.; vec3 N=normalize(normalize(vT)*q.x*1.25+normalize(vB)*q.y*1.25+fn*max(q.z,.3)); if(dot(fn,V)<0.) N=normalize(N-2.*fn*dot(N,fn)*0.); 
      float side=dot(N,V)<0.?-1.:1.; N*=side; float hu=min(vM.z,1.); vec3 c=t.rgb; if(vM.z>1.) c*=vec3(1.75,1.55,1.25); c*=mix(vec3(.94,.92,.80),vec3(1.32,1.08,.90),hu); 
      float ao=mix(.62,1.12,vM.x); oC=vec4(air(leafLight(c,N,V,vP,.045,ao,1.),vP),a); }`,{side:pe,alphaToCoverage:!0,uniforms:{uLS:{value:1}},defines:{TS:o,LB:"0.16"}}),l=e(r(1),"precision highp float; in vec2 vUv; uniform sampler2D tLeafC; out vec4 oC; void main(){ if(texture(tLeafC,vUv).a<.42) discard; oC=vec4(1.); }",{side:pe,uniforms:{uLS:{value:1}}}),h=v=>`in vec4 aP,aR; in vec2 aux; out vec2 vUv; ${v?"":"out vec3 vP,vN,vG,vT; out vec3 vM;"} uniform float uLS,uFlex; ${Xu}
    void main(){ float c=cos(aR.x),s=sin(aR.x); vec3 p=position; float hs=uLS; p.xz*=hs; vec3 n=normal; mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); p=R*p; n=R*n; 
      vec2 ln=aR.yz; vec3 g=normalize(vec3(ln.x,1.,ln.y)); p=vec3(p.x+g.x*p.y,p.y-(p.x*ln.x+p.z*ln.y),p.z+g.z*p.y); n=normalize(vec3(n.x+n.y*ln.x,n.y-n.x*ln.x-n.z*ln.y,n.z+n.y*ln.y));
      vec3 w=aP.xyz+p*aP.w; w+=windV(aP.xyz,uFlex*aux.x*aux.x*aP.w,aR.w)*vec3(1.,.3,1.); vUv=uv; ${v?"":"vP=w; vN=n; vG=g; vT=R*vec3(1.,0.,0.); vM=vec3(aux.x,aR.w,aux.y);"}
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,u=(v,y)=>e(h(0),xs+a+`in vec2 vUv; in vec3 vP,vN,vG,vT,vM; uniform sampler2D tLeafC,tLeafN; uniform float uCut;
    void main(){ vec3 V=normalize(cameraPosition-vP); vec3 fn=normalize(vN); float a=1.; vec3 c; vec3 N=fn; float r=vM.y,h=vM.x,ao,thin=1.;
    #if KIND==0
      float q=fract(r*17.31+vM.z*3.7); c=mix(vec3(.072,.105,.024),vec3(.170,.215,.050),q); c=mix(c,vec3(.27,.25,.10),step(.93,q)*.7); c*=mix(.62,1.25,h); c*=1.-.22*smoothstep(.12,.0,abs(vUv.x-.5)); ao=mix(.30,1.05,smoothstep(0.,.75,h)); if(dot(fn,V)<0.) N=-N; N=normalize(N+vG*.75); 
    #else
      vec4 t=texture(tLeafC,vUv); a=aEdge(t.a,vUv); if(a<.03) discard; c=t.rgb*vec3(1.06,.90,.92); vec3 q=texture(tLeafN,vUv).xyz*2.-1.; vec3 B=normalize(cross(fn,vT)); N=normalize(normalize(vT)*q.x+B*q.y+fn*max(q.z,.4)); if(dot(N,V)<0.) N=-N;
      ao=mix(.42,1.05,smoothstep(0.,.55,h));
      #if KIND==1
        c*=mix(vec3(.66,.74,.74),vec3(.95,.88,.76),r)*mix(.6,1.08,h); N=normalize(N+vG*.4);
      #elif KIND==2
        c*=mix(vec3(.70,.68,.60),vec3(1.10,.95,.78),r)*.88; N=normalize(N*.8+vG*.35);
      #elif KIND==3
        c*=1.05; N=normalize(N+vG*.9); thin=.45;
      #else
        c*=mix(vec3(.55,.50,.48),vec3(1.12,1.04,.95),r); ao=.9; thin=.12;
      #endif
    #endif
      oC=vec4(air(leafLight(c,N,V,vP,.05,ao,thin),vP),a); }`,{side:pe,alphaToCoverage:v>0,uniforms:{uLS:{value:1},uFlex:{value:y}},defines:{KIND:v,TS:o,LB:v===1?"0.04":"0.2"}}),d=e(h(1),"precision highp float; in vec2 vUv; uniform sampler2D tLeafC; out vec4 oC; void main(){ if(texture(tLeafC,vUv).a<.42) discard; oC=vec4(1.); }",{side:pe,uniforms:{uLS:{value:1},uFlex:{value:0}}}),f=e("out vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }",xs+Pc+`in vec3 vP,vN; uniform sampler2DArray tGC,tGN; uniform sampler2D tMask; uniform vec4 uRect;
    void lay(float l,vec2 p,float t,out vec3 c,out vec3 n){ vec2 a=p/t,b=mat2(.8,.6,-.6,.8)*p/(t*1.83)+.41; float k=smoothstep(.35,.65,n2(p*.55+l*7.)); vec3 ca=texture(tGC,vec3(a,l)).rgb,cb=texture(tGC,vec3(b,l)).rgb; vec3 na=texture(tGN,vec3(a,l)).xyz,nb=texture(tGN,vec3(b,l)).xyz; vec2 nn=(nb.xy*2.-1.)*vec2(1.,-1.); nn=vec2(nn.x*.8+nn.y*.6,nn.x*.6-nn.y*.8); c=mix(ca,cb,k); n=vec3(mix(na.xy*2.-1.,nn,k),mix(na.z,nb.z,k)); }
    void main(){ vec2 p=vP.xz; if(sPatch<.5){ if(sIn(p)||(sOn>.5&&sBw(p)+(n2(p*.8)-.5)*.35>.5)) discard; } vec3 N0=normalize(vN); vec4 m=texture(tMask,(p-uRect.xy)/uRect.zw); vec2 mq=(p-uRect.xy)/uRect.zw; if(mq.x<0.||mq.y<0.||mq.x>1.||mq.y>1.) m=vec4(0.,.12,0.,.3);
      vec3 c0,c1,c2,c3,q0,q1,q2,q3; lay(0.,p,2.6,c0,q0); lay(1.,p,1.7,c1,q1); lay(2.,p,2.2,c2,q2); lay(3.,p,1.1,c3,q3);
      float e=n2(p*5.)*.5+n2(p*13.)*.5; float g=1.; vec3 c=c2*.85; vec3 q=q2; float k;
      k=smoothstep(.28,.72,m.g+(q1.z-.5)*.7+(e-.5)*.5); c=mix(c,c1*.92,k); q=mix(q,q1,k);
      k=smoothstep(.35,.65,m.b+(e-.5)*.5); c=mix(c,c3,k); q=mix(q,q3,k);
      k=smoothstep(.36,.64,m.r+(q0.z-.5)*.35+(e-.5)*.45); 
      float wet=n2(p*.7+3.); c0*=vec3(.96,1.0,1.06)*mix(.82,1.14,wet); vec3 fd=texture(tGN,vec3(p*mat2(.6,.8,-.8,.6)/.62,0.)).xyz; float nr=smoothstep(9.,2.,distance(cameraPosition,vP)); c0*=mix(1.,.74+.52*fd.z,nr); q0.xy+=(fd.xy*2.-1.)*.5*nr; float lf=smoothstep(.60,.78,n2(p*.9+11.)*.55+m.g*.5+(q1.z-.45)*.35); c0=mix(c0,c1,lf*.85); q0=mix(q0,q1,lf*.85);
      c=mix(c,c0,k); q=mix(q,q0,k);
      c=mix(c,vec3(.105,.135,.036)*(.7+.6*e),smoothstep(12.,34.,distance(cameraPosition,vP))*.75*(1.-m.r)); vec3 T=normalize(vec3(1.,0.,0.)-N0*N0.x),B=normalize(cross(T,N0)); vec3 N=normalize(N0+T*q.x*1.05-B*q.y*1.05);
      vec4 v=vol(vP+vec3(0.,.55,0.)); float s=shT(vP+N0*.03,.10); vec3 V=normalize(cameraPosition-vP);
      float ao=mix(.62,1.05,q.z)*mix(1.,.55,smoothstep(.2,.9,m.a)*(1.-m.r));
      vec3 col=c*uSunC*s*max(dot(N,uSun),0.)*1.02+c*ambient(N,v)*ao+c*vec3(1.,.95,.5)*v.g*.20*ao; vec3 H=normalize(uSun+V); col+=uSunC*s*pow(max(dot(N,H),0.),10.)*.014;
      oC=vec4(air(col,vP),1.); }`),g=`in vec4 nw; out vec3 vP,vN,vL; out float vH; void main(){ mat4 M=modelMatrix;
    #ifdef USE_INSTANCING
      M=M*instanceMatrix;
    #endif
      vec4 w=M*vec4(position,1.); vP=w.xyz; mat3 m=mat3(M); vN=normalize(m*(nw.xyz/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vL=vec3(length(m[0]),length(m[1]),1.)*position; vH=w.y-M[3].y; gl_Position=projectionMatrix*viewMatrix*w; }`,x=v=>e(g,xs+Pc+`in vec3 vP,vN,vL; in float vH; uniform sampler2DArray tGC,tGN; uniform float uMoss;
    void tri(float l,float t,vec3 w,out vec3 c,out vec3 g,out float h){ vec3 a=texture(tGC,vec3(vP.zy/t,l)).rgb,b=texture(tGC,vec3(vP.xz/t,l)).rgb,d=texture(tGC,vec3(vP.xy/t,l)).rgb; c=a*w.x+b*w.y+d*w.z; vec3 na=texture(tGN,vec3(vP.zy/t,l)).xyz,nb=texture(tGN,vec3(vP.xz/t,l)).xyz,nd=texture(tGN,vec3(vP.xy/t,l)).xyz; vec2 A=na.xy*2.-1.,Bq=nb.xy*2.-1.,D=nd.xy*2.-1.; g=vec3(0.,-A.y,A.x)*w.x+vec3(Bq.x,0.,-Bq.y)*w.y+vec3(D.x,-D.y,0.)*w.z; h=na.z*w.x+nb.z*w.y+nd.z*w.z; }
    void main(){ vec3 N0=normalize(vN); vec3 w=pow(abs(N0),vec3(4.)); w/=w.x+w.y+w.z; vec3 c,g,mc,mg; float h,mh; tri(4.,1.25,w,c,g,h); tri(3.,.62,w,mc,mg,mh);
      float n=(n3(vP*2.4)-.5)*1.35+.5; float m=smoothstep(.40,.66,uMoss*(N0.y*.78+.10)+(n-.5)*.72+(mh-.5)*.16); m*=step(.01,uMoss);
      c*=vec3(1.42,1.33,1.18)*mix(.78,1.1,n); mc*=mix(.75,1.15,n); c=mix(c,mc,m); vec3 N=normalize(N0+mix(g*1.0,mg*.85,m)); float ao=mix(mix(.6,1.1,h),.55+.55*mh,m)*smoothstep(-.10,.32,vH+.06);
      vec4 v=vol(vP+N0*.4+vec3(0.,.3,0.)); float s=shT(vP+N0*.05,.06); vec3 V=normalize(cameraPosition-vP),H=normalize(uSun+V);
      vec3 col=c*uSunC*s*max(dot(N,uSun),0.)+c*ambient(N,v)*mix(.5,1.,ao)+c*vec3(1.,1.05,.45)*v.g*.2*ao; col+=uSunC*s*pow(max(dot(N,H),0.),16.)*.016; oC=vec4(air(col,vP),1.); }`,{uniforms:{uMoss:{value:v}}}),m=e(`void main(){ mat4 M=modelMatrix;
    #ifdef USE_INSTANCING
      M=M*instanceMatrix;
    #endif
      gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.); }`,"out highp vec4 oC; void main(){ oC=vec4(1.); }",{side:pe}),p=e("out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }",xs+"in vec3 vD; void main(){ vec3 d=normalize(vD); float m=pow(max(dot(d,uSun),0.),6.); vec3 c=mix(vec3(1.45,1.62,1.45),vec3(.62,1.02,1.62),smoothstep(.02,.75,d.y)); float n=n2(d.xz/(d.y+.25)*2.)*.6+n2(d.xz/(d.y+.25)*5.)*.4; c=mix(c,vec3(2.1,2.12,2.05),smoothstep(.45,.8,n)*.6); c+=vec3(1.6,1.35,.8)*m; if(d.y<0.02) c=mix(c,vec3(.40,.54,.33),smoothstep(.02,-.05,d.y)); oC=vec4(c,1.); }",{side:He,depthWrite:!1}),w=v=>e("uniform vec4 uB; uniform float uLen; out vec3 vQ; out float vD; void main(){ vec3 a=uB.xyz+uSun*uLen*position.y; vec3 s=normalize(cross(uSun,a-cameraPosition)); vec3 P=a+s*uB.w*2.2*position.x; vQ=vec3(position.xy,0.); vD=distance(P,cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }".replace("uniform vec4","uniform vec3 uSun; uniform vec4"),xs+"in vec3 vQ; in float vD; uniform float uI; void main(){ float e=exp(-vQ.x*vQ.x*4.5)-.011; float n=.62+.38*n2(vec2(vQ.x*3.2,uTime*.05+2.))+.25*(n2(vec2(vQ.x*9.,3.+uTime*.07))-.5); float t=smoothstep(0.,.45,vQ.y)*smoothstep(1.,.62,vQ.y); oC=vec4(vec3(1.,.93,.66)*max(e,0.)*n*t*uI*.52*smoothstep(1.5,5.,vD),1.); }",{uniforms:{uB:{value:new re(v[0],v[1],v[2],v[3])},uLen:{value:v[4]},uI:{value:v[5]}},transparent:!0,depthWrite:!1,side:pe,blending:Gs,blendSrc:Vi,blendDst:Vi});return{groundP:new Re({glslVersion:An,vertexShader:f.vertexShader,fragmentShader:f.fragmentShader,uniforms:{...f.uniforms,sPatch:{value:1}},defines:f.defines}),beam:w,wood:s,spray:c,sprayD:l,plant:u,plantD:d,ground:f,rock:x,solidD:m,sky:p}}var cv={beech_giant:[1,1.35,[.9,.85,.77],1],oak_giant:[0,1.25,[.98,.84,.7],.92],beech_twin:[1,1.2,[.98,.97,.88],.75],oak_arch:[0,1.3,[1,.9,.76],.9],oak_lean:[0,1.3,[1,.88,.74],.9],young0:[3,.8,[.86,.82,.72],.5],young1:[1,.9,[.86,.84,.76],.5],young2:[3,.8,[.8,.74,.64],.6],pine0:[2,.85,[.94,.84,.74],.3],pine1:[2,.85,[1,.86,.74],.3],sapling0:[3,.5,[.7,.62,.48],0],sapling1:[3,.5,[.7,.62,.48],0],sapling2:[3,.5,[.7,.62,.48],0],deadwood:[3,.7,[1.16,.98,.78],.1],twig:[3,.4,[.9,.72,.55],0]},qu=8;function Zu(i,t,e){let n=Xo(t.seed),s=Xo(t.seed+77),r=av(t),a=lv(e),o=new ze,c=de.uSun.value,l=new G,h=n;de.tMask.value=r.tex,de.uRect.value.copy(r.rect);let u=(H,T,M,F={})=>{let k=new le(H,T);return k.frustumCulled=!1,k.matrixAutoUpdate=!1,k.userData.d=M,Object.assign(k,F),o.add(k),k},d=u(new Ui(2,2,2),a.sky,null,{renderOrder:90});u(Or(r),a.groundP,a.solidD,{renderOrder:19}),u(r.mesh(e.lite?190:300),a.ground,a.solidD,{renderOrder:20});let f=t.trees.map(H=>({k:H[0],x:H[1],z:H[2],a:H[3],s:H[4],d:H[5],hero:1})),g=["young0","young1","young2","young0","young1","oak_arch","beech_twin","pine0","pine1","oak_lean"],x=t.start,m=Math.tan(x.fov*Math.PI/360)*16/9;for(let H=0;H<5200&&f.length<330;H++){let T=(h()*2-1)*62,M=-16+(h()*2-1)*66,F=Math.hypot(T,M+14);if(F>64||r.dist0(T,M)<(F>34?2.2:2.9)||t.clearings.some(ht=>Math.hypot(T-ht[0],M-ht[1])<ht[2]))continue;let k=x.z-M;if(k>0&&T/k>-.62&&T/k<m*1.05&&k<27)continue;let V=g[h()*(F>40?5:10)|0],tt=/oak|twin/.test(V),ot=tt?5.4:3.3;f.some(ht=>Math.hypot(ht.x-T,ht.z-M)<ot*(/oak|giant|twin/.test(ht.k)?1.15:1))||f.push({k:V,x:T,z:M,a:h()*6.283,s:ae(.85,1.2,h()),d:.05})}for(let H of t.shrubs)f.push({k:H[0],x:H[1],z:H[2],a:H[3],s:H[4],d:0,shrub:1});for(let H=0,T=0;H<2600&&T<210;H++){let M=(h()*2-1)*44,F=-18+(h()*2-1)*46,k=r.dist0(M,F),W=-F;k<1.7||W>-2&&W<15&&M/Math.max(W,.1)>-.75&&M/Math.max(W,.1)<1||Math.hypot(M,F)<4||t.clearings.some(tt=>Math.hypot(M-tt[0],F-tt[1])<tt[2])&&h()<.75||W<27&&W>0&&Math.abs(M-1.8)<5.5&&F>-27||(f.push({k:h()<.55?"sapling0":"sapling1",x:M,z:F,a:h()*6.283,s:ae(.6,1.15,h()),d:0,shrub:1}),T++)}let p=ku(f,r,s,e.lite),w=[...f,...p],_=new Wt,v=new Oe,y=new G,E=new G,A=new G(0,1,0),P=(H,T,M,F,k,W,V,tt)=>(v.setFromAxisAngle(A,k),tt&&v.premultiply(tt),new Wt().compose(new G(T,M,F),v,new G(W*V,W*V,W*V))),S=t.sunspots,b=new Map,R=[],L=0,D=0,I=new Oe,N=new Oe;for(let H of w){H===p[0]&&(h=s);let T=i.parts[H.k];H.y=r.height(H.x,H.z)-H.d,H.m=P(T,H.x,H.y,H.z,H.a,H.s,T.scale),I.setFromAxisAngle(A,H.a);let M=Math.cos(H.a),F=Math.sin(H.a),k=Math.hypot(H.x,H.z+14),W=H.nw?e.lite?.45:H.shrub?.8:.56:e.lite?H.hero?.72:k>34?.22:.5:H.hero||H.shrub?1:k>40?.34:.68,V=Math.max(8,T.ns*W|0),tt=Math.pow(W,-.42),ot=h()*.7;if(!/dead|twig/.test(H.k))for(let ht=0;ht<V;ht++){let dt=T.sp[ht*4]*T.ss*H.s,it=T.sp[ht*4+1]*T.ss*H.s,ct=T.sp[ht*4+2]*T.ss*H.s,St=H.x+dt*M+ct*F,ft=H.y+it,et=H.z-dt*F+ct*M,_t=r.height(St,et);if(ft<_t+.15)continue;let z=St-c.x*(ft-.35)/c.y,rt=et-c.z*(ft-.35)/c.y,lt=0;if(ft>1.8){for(let zt of S){let Kt=z-zt[0],Jt=rt-zt[1];if(zt.length>4){if(ft<zt[4]+.2)continue;let _n=(zt[4]-.35)/c.y;Kt+=c.x*_n,Jt+=c.z*_n}let Ue=Kt/(zt[2]+.16),Ji=Jt/(zt[3]+.16);if(Ue*Ue+Ji*Ji<1){lt=1;break}}!lt&&rt<9&&(H.nw||rt>-48)&&(r.dist(z,rt)<.3?gn(z*.8+5,rt*.8)>.16:gn(z*.42+5,rt*.42)>.22)&&(lt=.85)}for(let zt of t.windows||[])if((St-zt[0])**2+(ft-zt[1])**2+(et-zt[2])**2<zt[3]*zt[3]&&h()>zt[4]){lt=9;break}if(lt&&h()<lt*(rt<-13?.66:.92)){D++;continue}N.set(T.sq[ht*4]/127,T.sq[ht*4+1]/127,T.sq[ht*4+2]/127,T.sq[ht*4+3]/127).premultiply(I);let yt=T.sa[ht*4+1],at=[0,4,8,13][yt],K=T.sa[ht*4]/200*H.s*tt*1,Mt=(H.nw?"n":"")+Math.floor(St/qu)+","+Math.floor(et/qu),Lt=b.get(Mt);Lt||b.set(Mt,Lt=[]),Lt.push(St,ft,et,H.skip?0:K,N.x,N.y,N.z,N.w,at,T.sa[ht*4+2],T.sa[ht*4+3],Yi(ot+h()*.45)*255),L++}}let O=new Float32Array(L*4),X=0,B=(H,T)=>{let M=[],F=[];for(let k=0;k<H;k++)for(let W=0;W<=T;W++){let V=M.length/3;M.push(-.5,W/T,k,.5,W/T,k),W<T&&F.push(V,V+1,V+2,V+2,V+1,V+3)}return{p:new Ht(M,3),i:new Di(F,1),n:F.length}},Q=B(2,3),j=B(2,1),st=[];h=n;for(let[H,T]of b){H[0]==="n"&&(h=s);let M=T.length/12,F=new Uint32Array(M).map((et,_t)=>_t);for(let et=M-1;et>0;et--){let _t=h()*(et+1)|0,z=F[et];F[et]=F[_t],F[_t]=z}if(F=F.filter(et=>T[et*12+3]>0),M=F.length,!M)continue;let k=new Float32Array(M*4),W=new Int8Array(M*4),V=new Uint8Array(M*4),tt=new $e;for(let et=0;et<M;et++){let _t=F[et]*12;for(let z=0;z<4;z++)k[et*4+z]=T[_t+z],W[et*4+z]=T[_t+4+z]*127,V[et*4+z]=T[_t+8+z],O[X++]=T[_t+z];tt.expandByPoint(y.set(T[_t],T[_t+1],T[_t+2]))}tt.expandByScalar(.9);let ot=new an(k,4),ht=new an(W,4,!0),dt=new an(V,4,!0),it=et=>{let _t=new ki;return _t.setAttribute("position",et.p),_t.setIndex(et.i),_t.setAttribute("aP",ot),_t.setAttribute("aQ",ht),_t.setAttribute("aM",dt),_t.instanceCount=M,_t},ct={value:1},St=[it(Q),it(j)],ft=u(St[0],a.spray,a.sprayD);ft.onBeforeRender=(et,_t,z,rt,lt)=>{lt.uniforms.uLS.value=ft.userData.cur,lt.uniformsNeedUpdate=!0},ft.userData.cur=1,st.push({x:ft,geo:St,n:M,bb:tt,near:0,c:tt.getCenter(new G),kind:0})}h=n;let pt=[],Rt={};for(let H of w)H.skip||(Rt[H.k]||=[]).push(H);for(let H of t.logs)(Rt[H[0]]||=[]).push({k:H[0],x:H[1],z:H[2],a:H[3],s:H[4],y:r.height(H[1],H[2])+H[5],tiltG:1});for(let H=0;H<(e.lite?40:90);H++){let T,M,F,k=0;do T=(h()*2-1)*9,M=4-h()*34,F=r.dist(T,M);while((F<-.5||F>2.4)&&k++<40);(Rt.twig||=[]).push({k:"twig",x:T,z:M,a:h()*6.283,s:ae(.5,1.25,h()),y:r.height(T,M)+.005,tiltG:1})}for(let H in Rt){let T=i.parts[H],M=cv[H],F=a.wood(M[0],M[1],M[2],M[3],T.scale),k=Rt[H];for(let V of k){let tt=null;V.tiltG&&(tt=new Oe().setFromUnitVectors(A,r.normal(V.x,V.z))),V.m=P(T,V.x,V.y,V.z,V.a,V.s,T.scale,tt),V.rad=Math.max(T.h,1)*V.s}let W=[0,1].map(V=>{let tt=new Zn(T.geo[V],F,k.length);return tt.frustumCulled=!1,tt.matrixAutoUpdate=!1,tt.userData.d=a.solidD,tt.renderOrder=0,o.add(tt),tt});pt.push({li:k,ms:W,small:/sap|twig/.test(H)})}let Pt={};for(let H of t.rocks)(Pt[H[0]+"|"+(H[7]>.75?1:H[7]>.1?.8:0)]||=[]).push(H);for(let H in Pt){let[T,M]=H.split("|"),F=i.rocks[T],k=new Zn(F.geo,a.rock(+M),Pt[H].length);Pt[H].forEach((W,V)=>{v.setFromAxisAngle(A,W[3]),k.setMatrixAt(V,_.compose(y.set(W[1],r.height(W[1],W[2])+W[4]*W[6]*(.72-W[5]*1.6),W[2]),v,E.set(W[4]*F.scale,W[4]*F.scale*W[6],W[4]*F.scale)))}),k.frustumCulled=!1,k.matrixAutoUpdate=!1,k.userData.d=a.solidD,k.renderOrder=1,o.add(k)}let kt={grass:(()=>{let H=[],T=[],M=[],F=[],k=[],W=Xo(5);for(let V=0;V<11;V++){let tt=W()*6.283,ot=W()*.11,ht=ae(.55,1.15,W()),dt=ae(.18,.62,W()),it=ae(.01,.019,W()),ct=Math.cos(tt),St=Math.sin(tt),ft=Math.cos(tt+1)*ot,et=Math.sin(tt+1)*ot,_t=tt+1.57+(W()-.5)*1.2,z=Math.cos(_t),rt=Math.sin(_t),lt=W(),yt=H.length/3;for(let at=0;at<=3;at++){let K=at/3,Mt=it*(1-K**1.6)*(at===3?0:1),Lt=ht*.32*(K-.28*dt*K*K),zt=dt*.32*K*K,Kt=at===3?1:2;for(let Jt=0;Jt<Kt;Jt++){let Ue=Kt===1?0:Jt?1:-1;H.push(ft+ct*zt+z*Mt*Ue,Lt,et+St*zt+rt*Mt*Ue),T.push(-rt,.25,z),M.push(Kt===1?.5:Jt,K),F.push(K,lt)}if(at<3){let Jt=yt+at*2;at<2?k.push(Jt,Jt+1,Jt+2,Jt+2,Jt+1,Jt+3):k.push(Jt,Jt+1,Jt+2)}}}return{P:H,N:T,U2:M,X:F,I:k}})(),fern:J(11,5,H=>{let T=ae(.95,1.25,H());return{len:ae(.6,.84,H()),wid:.36,rise:T,droop:ae(.75,1.15,H()),cell:12,off:.02}},11,.7),herb:J(7,2,H=>({len:ae(.26,.4,H()),wid:.34,rise:ae(.35,1.1,H()),droop:.5,cell:H()>.5?10:11,off:.02,y:H()*.1}),12,.9),flower:J(3,2,(H,T)=>({len:ae(.42,.62,H()),wid:.3,rise:1.45-T*.1,droop:.12,cell:14,off:.03,face:1}),13,2.1),leaf:J(1,2,()=>({len:.13,wid:.12,rise:.1,droop:-.35,cell:15,off:0,quarter:1}),14,0)};function J(H,T,M,F,k){let W=Xo(F),V=[],tt=[],ot=[],ht=[],dt=[];for(let it=0;it<H;it++){let ct=M(W,it),St=it*2.399+W()*.6*k,ft=Math.cos(St),et=Math.sin(St),_t=V.length/3,z=ct.off,rt=ct.y||0,lt=ct.rise,yt=ct.len/T,at=ct.quarter?.5:1;for(let K=0;K<=T;K++){let Mt=K/T,Lt=ct.wid*.5,zt=-Math.sin(lt),Kt=Math.cos(lt);for(let Jt of[-1,1]){let Ue=ct.face?0:.1*ct.wid;V.push(z*ft-et*Lt*Jt,rt+Ue,z*et+ft*Lt*Jt),tt.push(zt*ft,Kt,zt*et);let Ji=(Jt*.5+.5)*at*.97+.015,_n=ct.quarter?.5+.5*(1-Mt):1-Mt;ot.push((ct.cell%4+Ji)/4,((ct.cell/4|0)+_n*.985+.0075)/4),ht.push(Math.min(1,rt/.32+Mt*.3),it/H)}if(K<T){let Jt=_t+K*2;dt.push(Jt,Jt+1,Jt+2,Jt+2,Jt+1,Jt+3)}z+=Math.cos(lt)*yt,rt+=Math.sin(lt)*yt,lt-=ct.droop/T}}return{P:V,N:tt,U2:ot,X:ht,I:dt}}let nt={};for(let H in kt){let T=kt[H];nt[H]={p:new Ht(T.P,3),n:new Ht(T.N,3),u:new Ht(T.U2,2),x:new Ht(T.X,2),i:new Di(T.I,1)}}let gt={grass:[],fern:[],herb:[],flower:[],leaf:[]},Nt=new G,At=e.lite?.42:1,qt=(H,T)=>{for(let M of t.rocks)if(M[7]>0&&Math.hypot(H-M[1],T-M[2])<M[4]*.92)return 1;for(let M of t.trees)if(Math.hypot(H-M[1],T-M[2])<(/giant/.test(M[0])?1:.5))return 1;return 0},_e=(H,T,M,F,k,W=0)=>{r.normal(T,M,Nt),gt[H].push(T,r.height(T,M)+W,M,F,h()*6.283,Yi(Nt.x*.7+(h()-.5)*k,-.6,.6),Yi(Nt.z*.7+(h()-.5)*k,-.6,.6),h())},U=(H,T,M,F,k)=>{for(let W=0;W<H;W++){let V=(h()*2-1)*T,tt=ae(M,F,h());k(V,tt,r.dist(V,tt))}};U(112e3*At,15,8,-42,(H,T,M)=>{if(M<-.12||qt(H,T))return;let F=r.maskAt(H,T,3),k=Math.exp(-Math.max(M,0)*.45),W=gn(H*.5+2,T*.5)*.5+.5;h()>F*(.2+1.1*k)*(.35+W)*(Math.abs(H)>9?.6:1)||_e("grass",H,T,ae(.4,.95,h())*ae(.5,.95,Le(-.1,.9,M))*(.75+.5*W),.3)}),U(56e3*At,17,8,-44,(H,T,M)=>{if(M<.28||qt(H,T))return;let F=gn(H*.38-4,T*.38+9),k=r.maskAt(H,T,3);h()>Le(-.55,.25,F)*Le(.15,1,M)*(.35+.65*k)*.95||_e("herb",H,T,ae(.4,.92,h()**1.4),.5)}),U(1500*At,14,6,-38,(H,T,M)=>{M<1||qt(H,T)||h()>Le(.02,.4,gn(H*.3+20,T*.3))*.8||_e("fern",H,T,ae(.55,1.05,h()),.3)});for(let H of t.ferns)for(let T=0;T<3;T++)_e("fern",H[0]+(T?(h()-.5)*.55:0),H[1]+(T?(h()-.5)*.55:0),H[2]*(T?.72:1),.25);U(5200*At,13,6,-36,(H,T,M)=>{M<.15||M>4.5||qt(H,T)||h()>Le(.12,.5,gn(H*.55+40,T*.55-3))||_e("flower",H,T,ae(.55,1.05,h()),.35)}),U(3e4*At,13,9,-34,(H,T,M)=>{let F=r.maskAt(H,T,1),k=M<-.3;h()>(k?.035:.1+.9*F)||_e("leaf",H,T,ae(.55,1.05,h()),.7,.012)}),h=s,Vu({G:r,R:h,put:_e,dens:At,mix:ae,ss:Le,fbm:gn,taken:(H,T)=>qt(H,T)});let ge={grass:[0,.05],fern:[1,.035],herb:[2,.02],flower:[3,.05],leaf:[4,0]},Vt={grass:[9,38],fern:[14,40],herb:[9,38],flower:[10,30],leaf:[6,24]};for(let H in gt){let T=gt[H],M=a.plant(...ge[H]),F=new Map,k=5;for(let W=0;W<T.length;W+=8){let V=Math.floor(T[W]/k)*1e3+Math.floor(T[W+2]/k),tt=F.get(V);tt||F.set(V,tt=[]),tt.push(W)}for(let W of F.values()){let V=W.length,tt=new Float32Array(V*4),ot=new Float32Array(V*4),ht=new $e;W.forEach((St,ft)=>{for(let et=0;et<4;et++)tt[ft*4+et]=T[St+et],ot[ft*4+et]=T[St+4+et];ht.expandByPoint(y.set(T[St],T[St+1],T[St+2]))}),ht.expandByScalar(.7);let dt=new ki,it=nt[H];dt.setAttribute("position",it.p),dt.setAttribute("normal",it.n),dt.setAttribute("uv",it.u),dt.setAttribute("aux",it.x),dt.setIndex(it.i),dt.setAttribute("aP",new an(tt,4)),dt.setAttribute("aR",new an(ot,4)),dt.instanceCount=V;let ct=u(dt,M,H==="fern"||H==="herb"?a.plantD:null);ct.userData.cur=1,ct.onBeforeRender=(St,ft,et,_t,z)=>{z.uniforms.uLS&&(z.uniforms.uLS.value=ct.userData.cur,z.uniformsNeedUpdate=!0)},st.push({x:ct,geo:[dt,dt],n:V,bb:ht,c:ht.getCenter(new G),kind:1,rg:Vt[H],tris:it.i.count/3})}}for(let H of t.beams||[]){let T=new ue;T.setAttribute("position",new Ht([-1,0,0,1,0,0,-1,1,0,1,1,0],3)),T.setIndex([0,1,2,2,1,3]),u(T,a.beam(H),null,{renderOrder:95})}let Dt=ov(O,X/4,c,r,[-40,-1,-100,100,24,120],[100,24,120]);de.tVol.value=Dt.tex,de.uVMin.value.copy(Dt.min),de.uVSize.value.copy(Dt.size);let Et=new xi,ce=new rn,wt={tris:0,draws:0};function Gt(H,T){Et.setFromProjectionMatrix(_.multiplyMatrices(H.projectionMatrix,H.matrixWorldInverse)),l.setFromMatrixPosition(H.matrixWorld);let M=T==="shadow",F=e.lite?.62:1;wt.tris=0;for(let k of st){if(!Et.intersectsBox(k.bb)||M&&!k.x.userData.d){k.x.visible=!1;continue}if(k.x.visible=!0,M){k.x.geometry=k.geo[1],k.geo[1].instanceCount=k.n,k.x.userData.cur=1;continue}let W=Math.max(0,k.bb.distanceToPoint(l)),V;if(k.kind){if(V=1-Le(k.rg[0]*F,k.rg[1]*F,W),V=V*V*.97+V*.03,V<.012){k.x.visible=!1;continue}let tt=Math.max(1,k.n*V|0);k.geo[0].instanceCount=tt,k.x.userData.cur=Math.min(2.2,Math.pow(V,-.45)),wt.tris+=tt*k.tris}else{V=Math.min(1,Math.pow(11*F/Math.max(W,.1),.95)),V=Math.max(V,.16);let tt=W<9*F?0:1;k.x.geometry=k.geo[tt];let ot=Math.max(1,k.n*V|0);k.geo[tt].instanceCount=ot,k.x.userData.cur=Math.pow(V,-.36),wt.tris+=ot*(tt?4:12)}k.x.renderOrder=2+Math.min(16,W*.3)}for(let k of pt){let W=[0,0];for(let V of k.li){if(ce.center.set(V.x,V.y+V.rad*.5,V.z),ce.radius=V.rad*.75,!Et.intersectsSphere(ce))continue;let tt=Math.hypot(V.x-l.x,V.z-l.z);if(k.small&&!M&&tt>30)continue;let ot=M?V.hero?0:1:tt<(e.lite?15:27)?0:1;k.ms[ot].setMatrixAt(W[ot]++,V.m)}k.ms.forEach((V,tt)=>{V.count=W[tt],V.visible=W[tt]>0,V.visible&&(V.instanceMatrix.needsUpdate=!0),wt.tris+=W[tt]*V.geometry.index.count/3})}}let Ae=[...w.filter(H=>!H.shrub&&!H.skip).map(H=>[H.x,H.z,{beech_giant:.98,oak_giant:1.12,beech_twin:.55,oak_arch:.72,oak_lean:.72}[H.k]||.32]),...t.rocks.filter(H=>H[7]>0).map(H=>[H[1],H[2],H[4]*.92]),[2.2,-4.6,.22],[3,-4.75,.28],[3.9,-4.9,.28]];return{root:o,skyMesh:d,ground:r,cull:Gt,stat:wt,solids:Ae,mats:a,info:{trees:f.filter(H=>!H.shrub).length,shrubs:f.filter(H=>H.shrub).length,sprays:L,cut:D,plants:Object.fromEntries(Object.entries(gt).map(([H,T])=>[H,T.length/8])),chunks:st.length}}}var hv="out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }";function $u(i,t){let e=new Oo({canvas:i,antialias:!1,powerPreference:"high-performance",depth:!1,stencil:!1,alpha:!1,preserveDrawingBuffer:!!window.__TEST});e.autoClear=!1,e.outputColorSpace=mi,e.toneMapping=kn,e.sortObjects=!0,e.info.autoReset=!1;let n=new le(new ue().setAttribute("position",new Ht([-1,-1,0,3,-1,0,-1,3,0],3)));n.frustumCulled=!1;let s=new vi;s.add(n);let r=new os,a=(S,b)=>{n.material=S,e.setRenderTarget(b),e.render(s,r)},o=(S,b,R)=>new Re({glslVersion:An,vertexShader:hv,fragmentShader:`precision highp float; in vec2 vUv; out vec4 oC;
`+S,uniforms:b,depthTest:!1,depthWrite:!1,defines:R||{}});function c(S,b){let R=new Wt().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),L=de.uSun.value;[[22,0,-11,t.lite?2048:4096,de.tS0,de.uM0,9e-4],[80,0,-18,t.lite?1024:2048,de.tS1,de.uM1,.0022]].forEach(([D,I,N,O,X,B,Q])=>{let j=new Bi(-D,D,D,-D,1,160);j.position.set(I,1,N).addScaledVector(L,80),j.lookAt(I,1,N),j.updateMatrixWorld(),j.updateProjectionMatrix();let st=new $n(O,O,pn);st.compareFunction=us,st.minFilter=st.magFilter=ye;let pt=new Ze(O,O,{depthTexture:st,minFilter:Pe,magFilter:Pe}),Rt=[];b.cull(j,"shadow"),S.traverse(Pt=>{Pt.isMesh&&(Rt.push([Pt,Pt.material,Pt.visible]),Pt.userData.d?Pt.material=Pt.userData.d:Pt.visible=!1)}),e.setRenderTarget(pt),e.clear(!0,!0,!1),e.render(S,j),Rt.forEach(([Pt,kt,J])=>{Pt.material=kt,Pt.visible=J}),X.value=st,R.identity().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5-Q,0,0,0,1),B.value.multiplyMatrices(R,j.projectionMatrix).multiply(j.matrixWorldInverse)})}let l=0,h=0,u,d,f=[],g=[],x={type:Hi,format:Be,minFilter:ye,magFilter:ye,depthBuffer:!1},m=o(`precision highp sampler2DShadow; precision highp sampler3D; uniform sampler2D tD; uniform sampler2DShadow tS0; uniform sampler3D tVol; uniform mat4 uM0,uIV; uniform vec3 uSun,uCamP,uVMin,uVSize; uniform float uTime;
    void main(){ float z=texture(tD,vUv).r; vec4 p=uIV*vec4(vUv*2.-1.,z*2.-1.,1.); p/=p.w; vec3 V=p.xyz-uCamP; float L=length(V); V/=L; L=min(L,34.); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float s=0.; const int N=STEPS; float t0=1.5;
      for(int i=0;i<N;i++){ float t=t0+(L-t0)*(float(i)+n)/float(N); if(L<t0) break; vec3 P=uCamP+V*t; vec3 a=(uM0*vec4(P,1.)).xyz; vec2 e=abs(a.xy-.5); if(max(e.x,e.y)<.49){ float g=texture(tVol,(P-uVMin)/uVSize).g; s+=texture(tS0,a)*(.35+.65*smoothstep(.15,.7,g)); } }
      float ph=.10+1.05*pow(max(dot(V,uSun)*.5+.5,0.),6.); s=s/float(N)*max(L-t0,0.)*ph; oC=vec4(vec3(s),L); }`,{tD:{value:null},tS0:de.tS0,tVol:de.tVol,uM0:de.uM0,uIV:{value:new Wt},uSun:de.uSun,uCamP:{value:new G},uVMin:de.uVMin,uVSize:de.uVSize,uTime:de.uTime},{STEPS:t.lite?10:28}),p=o("uniform sampler2D t; uniform vec2 d; void main(){ vec4 c=texture(t,vUv)*.196; float w=.196; float z=texture(t,vUv).a; for(int i=1;i<5;i++){ float k=i==1?.175:i==2?.121:i==3?.065:.027; for(int s=-1;s<2;s+=2){ vec4 q=texture(t,vUv+d*float(i*s)); float g=RAY==1?k*exp(-abs(q.a-z)*.35):k; c+=q*g; w+=g; } } oC=c/w; if(RAY==1) oC.a=z; }",{t:{value:null},d:{value:new Yt}},{RAY:1}),w=o(p.fragmentShader.split(`oC;
`)[1],{t:{value:null},d:{value:new Yt}},{RAY:0}),_=o("uniform sampler2D t; uniform float k; void main(){ vec3 c=max(min(texture(t,vUv).rgb,vec3(12.)),vec3(0.)); float l=dot(c,vec3(.25,.6,.15)); oC=vec4(k>.5?c*smoothstep(1.0,2.6,l):c,1.); }",{t:{value:null},k:{value:1}}),v=o(`uniform sampler2D tM,tR,b0,b1,b2; uniform float uExp,sFx; uniform vec2 px;
    vec3 fit(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    vec3 tm(vec3 c){ return fit(c); }
    void main(){ vec3 c=texture(tM,vUv).rgb; vec3 s=(texture(tM,vUv+vec2(px.x,0.)).rgb+texture(tM,vUv-vec2(px.x,0.)).rgb+texture(tM,vUv+vec2(0.,px.y)).rgb+texture(tM,vUv-vec2(0.,px.y)).rgb)*.25; vec3 e=c-s; c=max(c+clamp(e,-.18*c-.02,.18*c+.02)*sFx,0.);
      float r=texture(tR,vUv).r; if(sFx>.002){ c+=vec3(1.,.93,.66)*r*.019*sFx; c+=sFx*(texture(b0,vUv).rgb*.5+texture(b1,vUv).rgb*.35+texture(b2,vUv).rgb*.3)*.11; }
      c*=uExp; c=tm(c*.62); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,.93); c=mix(c,c*c*(3.-2.*c),.10); c=mix(c,c*vec3(1.035,1.0,.955),.8*sFx);
      vec2 q=vUv-.5; c*=1.-dot(q,q)*.12*sFx; c=pow(max(c,0.),vec3(1./2.2)); c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; oC=vec4(c,1.); }`,{tM:{value:null},tR:{value:null},b0:{value:null},b1:{value:null},b2:{value:null},sFx:Me.sFx,uExp:{value:1},px:{value:new Yt}});function y(S,b,R){e.setPixelRatio(1),e.setSize(S,b,!1),l=Math.max(2,Math.round(S*R)),h=Math.max(2,Math.round(b*R)),e.setSize(l,h,!1),[u,d,...f,...g].forEach(N=>{N?.depthTexture?.dispose(),N?.dispose()});let L=new $n(l,h,pn);u=new Ze(l,h,{...x,depthBuffer:!0,samples:t.msaa,depthTexture:L});let D=N=>new Ze(Math.max(1,l/N|0),Math.max(1,h/N|0),x);d=D(t.lite?4:2),f=[d.clone(),D(4),D(8),D(20)],g=[null,D(4),D(8),D(20)].filter(Boolean)}let E=new Wt,A=(S,b,R,L)=>{S.uniforms.t.value=b.texture,S.uniforms.d.value.set(L/b.width,0),a(S,R),S.uniforms.t.value=R.texture,S.uniforms.d.value.set(0,L/b.height),a(S,b)};function P(S,b,R,L){if(e.info.reset(),e.setRenderTarget(u),e.clear(!0,!0,!1),S&&e.render(S,b),R&&e.render(R,L),Me.sFx.value>.002){m.uniforms.tD.value=u.depthTexture,m.uniforms.uIV.value.copy(E.multiplyMatrices(b.projectionMatrix,b.matrixWorldInverse)).invert(),m.uniforms.uCamP.value.setFromMatrixPosition(b.matrixWorld),a(m,d),A(p,d,f[0],1.4);let N=u;[1,2,3].forEach((O,X)=>{_.uniforms.t.value=N.texture,_.uniforms.k.value=X?0:1,a(_,f[O]),A(w,f[O],g[O-1],1.2),N=f[O]})}let I=v.uniforms;I.tM.value=u.texture,I.tR.value=d.texture,I.b0.value=f[1].texture,I.b1.value=f[2].texture,I.b2.value=f[3].texture,I.px.value.set(1/l,1/h),a(v,null)}return{r:e,size:y,get main(){return u},shadows:c,frame:P,out:v,get dims(){return[l,h]}}}var Br;var Jo=5.67*Math.PI/180,od=1672,ld=941,Ku=Math.cos(Jo),Ju=Math.sin(Jo);function ei(i,t,e){let n=(i-od/2)/1057,s=(ld/2-t)/1057;return[e*n,e*(s*Ku-Ju),-e*(Ku+s*Ju)]}var ni=(i,t,e)=>i<t?t:i>e?e:i,me=(i,t,e)=>i+(t-i)*e,Ee=(i,t,e)=>{let n=ni((e-i)/(t-i),0,1);return n*n*(3-2*n)};function _s(i,t=0,e=0){let n=Math.imul(i|0,374761393)^Math.imul(t|0,668265263)^Math.imul((e|0)+77,1274126177);return n=Math.imul(n^n>>>13,1274126177),n=Math.imul(n^n>>>15,2246822519),n^=n>>>16,(n>>>0)/4294967296}function In(i){let t=i|0;return()=>{t=t+1831565813|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function xn(i,t,e=0){let n=Math.floor(i),s=Math.floor(t),r=i-n,a=t-s;return r=r*r*r*(r*(r*6-15)+10),a=a*a*a*(a*(a*6-15)+10),me(me(_s(n,s,e),_s(n+1,s,e),r),me(_s(n,s+1,e),_s(n+1,s+1,e),r),a)}function bi(i,t,e,n=0){let s=.5,r=0,a=0;for(let o=0;o<e;o++)r+=s*xn(i,t,n+o),a+=s,s*=.5,i=i*2.03+11.3,t=t*2.03+5.7;return r/a}var cd=[[985,941,3.7],[893,800,5.7],[775,700,9],[738,642,12.5],[792,604,20],[885,578,32],[992,547,52],[1078,521,74],[1130,498,96]],uv=[...Du,[-.6,17],[1,8],[.95,1]].concat(cd.map(i=>{let t=ei(...i);return[t[0],t[2]]}),[[33,-116],[43,-140],[47,-168],[42,-200],[30,-235]]),dv=1.22,vn=(()=>{let i=uv,t=[];for(let o=0;o<i.length-1;o++){let c=i[Math.max(0,o-1)],l=i[o],h=i[o+1],u=i[Math.min(i.length-1,o+2)],d=Math.max(2,Math.ceil(Math.hypot(h[0]-l[0],h[1]-l[1])/.7));for(let f=0;f<d;f++){let g=f/d,x=m=>.5*(2*l[m]+(h[m]-c[m])*g+(2*c[m]-5*l[m]+4*h[m]-u[m])*g*g+(3*l[m]-c[m]-3*h[m]+u[m])*g*g*g);t.push([x(0),x(1)])}}t.push(i[i.length-1]);let e=0,n=[0];for(let o=1;o<t.length;o++)e+=Math.hypot(t[o][0]-t[o-1][0],t[o][1]-t[o-1][1]),n.push(e);let s=0,r=1e9;t.forEach((o,c)=>{let l=Math.hypot(o[0],o[1]);l<r&&(r=l,s=c)});let a=n[s];return{pts:t,S:n.map(o=>o-a)}})(),hd=[];for(let i=0;i<vn.pts.length-1;i+=8){let t=Math.min(vn.pts.length-1,i+8),e=vn.pts[i+t>>1],n=0;for(let s=i;s<=t;s++)n=Math.max(n,Math.hypot(vn.pts[s][0]-e[0],vn.pts[s][1]-e[1]));hd.push([i,t,e[0],e[1],n])}function nr(i,t,e=14){let n=e*e,s=e,r=0,a=-1;for(let[o,c,l,h,u]of hd){let d=Math.hypot(i-l,t-h)-u;if(!(d>0&&d*d>n))for(let f=o;f<c;f++){let g=vn.pts[f],x=vn.pts[f+1],m=x[0]-g[0],p=x[1]-g[1],w=ni(((i-g[0])*m+(t-g[1])*p)/(m*m+p*p),0,1),_=i-g[0]-m*w,v=t-g[1]-p*w,y=_*_+v*v;y<n&&(n=y,a=f,s=Math.sqrt(y)*(m*v-p*_>0?1:-1),r=vn.S[f]+(vn.S[f+1]-vn.S[f])*w)}}return{d:Math.abs(s),lat:s,s:r,hit:a>=0}}function ir(i){let t=vn.S,e=0;for(;e<t.length-2&&t[e+1]<i;)e++;let n=ni((i-t[e])/(t[e+1]-t[e]),0,1),s=vn.pts[e],r=vn.pts[e+1],a=Math.hypot(r[0]-s[0],r[1]-s[1]);return{x:me(s[0],r[0],n),z:me(s[1],r[1],n),tx:(r[0]-s[0])/a,tz:(r[1]-s[1])/a}}var ud=[[-150,590,13.8],[90,588,13.6],[340,588,13.4],[516,605,12.5],[615,592,15.8],[650,584,18.5],[688,580,24],[736,577,29],[776,574,33],[806,570,37],[834,566,41],[862,562,45],[890,558,49],[916,554,53],[942,549,57],[968,544,62],[994,538,67],[1020,531,73],[1046,524,79],[1072,517,86],[1098,509,93]],dd=[[1012,618,15],[1090,648,12.6],[1180,682,10.8],[1290,712,9.2],[1420,742,8],[1560,765,7],[1700,795,6.1]],fv=[[250,412,60],[447,449,62],[110,367,80],[330,386,84],[540,421,90],[700,446,96],[870,473,102],[960,488,106],[600,500,52],[300,500,32],[760,520,60],[420,470,45],[150,470,34],[860,530,62],[100,690,4.6],[300,745,4.7],[480,870,3.7],[60,600,6.4],[220,610,8],[560,690,7.5],[1400,560,17],[1672,560,12.5],[1200,506,74],[1350,488,68],[1500,469,58],[1672,447,48],[1200,560,28],[1450,510,30],[1180,514,78],[1382,418,150],[1150,441,165],[1300,423,155],[1560,411,160],[1672,405,170],[1250,466,118],[1050,480,122],[960,466,185],[700,441,190],[905,478,190],[600,425,270],[850,434,320],[800,414,470],[950,404,680],[500,404,420],[1100,420,420],[200,372,420],[1500,392,420]],pv=[[0,-1.7,0],[.9,-1.72,2.5],[1,-1.5,9],[-.6,-1.1,17],[-5,-.3,28],[-12,1.4,42],[-19,3.2,62],[-9,-.6,7],[10,-1.1,7],[-28,2,18],[28,.8,20],[24,-.4,-6],[48,1.2,-14],[110,5,-12],[-32,.6,-8],[-70,5,-20],[-120,8,-60],[0,8,105],[70,9,80],[-70,11,80],[0,18,260],[230,14,120],[-230,18,120],[260,4,-120],[-260,8,-160],[0,34,800],[800,18,300],[-800,24,300],[900,-16,-500],[-900,-14,-500],[0,-27,-1500],[900,-26,-1300],[-900,-26,-1300]],Qu=(i,t)=>{let e=Math.hypot(i,t),n=e<1e-6?.1:Math.log1p(e/10)/e;return[i*n,t*n]},ju=i=>i<1e-12?0:i*Math.log(i)*.5,mv=(()=>{let i=[...cd,...ud,...dd,...fv].map(c=>ei(...c)).concat(pv),t=i.length,e=t+3,n=i.map(c=>Qu(c[0],c[2])),s=Array.from({length:e},()=>new Float64Array(e+1));for(let c=0;c<t;c++){for(let l=0;l<t;l++){let h=n[c][0]-n[l][0],u=n[c][1]-n[l][1];s[c][l]=ju(h*h+u*u)}s[c][c]+=.012,s[c][t]=s[t][c]=1,s[c][t+1]=s[t+1][c]=n[c][0],s[c][t+2]=s[t+2][c]=n[c][1],s[c][e]=i[c][1]}for(let c=0;c<e;c++){let l=c;for(let h=c+1;h<e;h++)Math.abs(s[h][c])>Math.abs(s[l][c])&&(l=h);[s[c],s[l]]=[s[l],s[c]];for(let h=c+1;h<e;h++){let u=s[h][c]/s[c][c];if(u)for(let d=c;d<=e;d++)s[h][d]-=u*s[c][d]}}let r=new Float64Array(e);for(let c=e-1;c>=0;c--){let l=s[c][e];for(let h=c+1;h<e;h++)l-=s[c][h]*r[h];r[c]=l/s[c][c]}let a=Float64Array.from(n,c=>c[0]),o=Float64Array.from(n,c=>c[1]);return(c,l)=>{let[h,u]=Qu(c,l),d=r[t]+r[t+1]*h+r[t+2]*u;for(let f=0;f<t;f++){let g=h-a[f],x=u-o[f];d+=r[f]*ju(g*g+x*x)}return d}})(),gv=[[1090,384,900,230,9],[760,398,760,200,5],[560,392,900,240,6],[1330,392,700,180,5],[300,390,800,240,6]].map(i=>{let t=ei(i[0],i[1],i[2]);return[t[0],t[2],i[3],i[4]]});function fd(i,t){return zu(i,t,pd(i,t))}function pd(i,t){let e=Math.hypot(i,t),n=nr(i,t,9),s=mv(i,t),r=Ee(1.2,6,n.d);if(s+=(xn(i/7.5,t/7.5,5)-.5)*.34*r+(xn(i/2.3,t/2.3,6)-.5)*.11*r+(xn(i/1.1,t/1.1,8)-.5)*.03,e>60){s+=(bi(i/46,t/46,3,21)-.5)*2.6*Ee(60,190,e)*r;let a=Ee(190,520,e);if(a>0){s+=(bi(i/210,t/210,3,31)-.5)*9*a;for(let o of gv){let c=((i-o[0])**2+(t-o[1])**2)/(o[2]*o[2]);c<9&&(s+=o[3]*Math.exp(-c)*a)}}}return n.d<1.6&&(s-=.05*Math.exp(-(((n.d-.62)/.24)**2))-.02*Math.exp(-((n.d/.3)**2))),s}var Bt={x0:-84,x1:92,z0:-196,z1:72,hs:.4,ms:.2},ys=null,Qe={w:Math.round((Bt.x1-Bt.x0)/Bt.hs)+1,h:Math.round((Bt.z1-Bt.z0)/Bt.hs)+1};function vv(){ys=new Float32Array(Qe.w*Qe.h);for(let i=0;i<Qe.h;i++)for(let t=0;t<Qe.w;t++)ys[i*Qe.w+t]=fd(Bt.x0+t*Bt.hs,Bt.z0+i*Bt.hs);return ys}function We(i,t){let e=(i-Bt.x0)/Bt.hs,n=(t-Bt.z0)/Bt.hs;if(e<0||n<0||e>=Qe.w-1||n>=Qe.h-1)return fd(i,t);let s=e|0,r=n|0,a=e-s,o=n-r,c=r*Qe.w+s;return me(me(ys[c],ys[c+1],a),me(ys[c+Qe.w],ys[c+Qe.w+1],a),o)}var ne=(i,t,e)=>{let n=ei(i,t,e);return[n[0],n[2]]},Ge={x:ne(62,600,6.3)[0],z:ne(62,600,6.3)[1],r:.62},er=[[...ne(292,742,4.75),.66,.4,.5,.25,1],[...ne(474,868,3.75),.275,.2,.24,-.2,2],[...ne(38,640,5.2),.5,.3,.42,.4,3],[...ne(720,829,5.2),.15,.1,.12,.2,4],[...ne(742,880,4.45),.2,.085,.15,.1,5],[...ne(1640,893,4.3),.25,.17,.22,.5,6],[...ne(950,672,10),.3,.2,.24,.2,7],[...ne(1388,896,4.2),.12,.085,.1,.2,8],[...ne(1015,752,7.2),.13,.08,.1,.9,9],[...ne(998,730,7.9),.11,.08,.1,.2,10],[...ne(1228,852,5),.1,.06,.08,.2,11],[...ne(1108,780,6.4),.15,.1,.12,1.2,12],[...ne(1100,895,4.2),.085,.05,.07,.3,13],[...ne(190,418,58),1.9,.75,1.3,.1,14],[...ne(215,424,55),1.2,.6,1,.6,15],[...ne(398,465,48),1.05,.6,.9,.2,16],[...ne(1310,490,66),1.6,1,1.3,.2,17],[...ne(1335,489,66),1,.8,1,.9,18],[...ne(1648,442,48),1.1,.6,.9,.3,19],[...ne(1620,448,49),.7,.45,.6,.8,20],[...ne(1265,498,70),.8,.5,.7,.1,21],[...ne(1240,500,71),.6,.4,.5,.7,22]];{let i=In(5);for(let t=0;t<26;t++){let e=t/26,n=ne(me(1130,1640,e),me(503,450,e)+3,me(82,50,e));er.push([n[0]+(i()-.5)*2,n[1]+(i()-.5)*2,.3+i()*.4,.22+i()*.2,.3+i()*.3,i()*6,30+t])}for(let t=0;t<60;t++){let e=-14+i()*128,n=i()<.5?-1:1,s=ir(e),r=n*(1.25+i()*i()*.9),a=.05+i()*i()*.15;e>1&&e<9&&r<0||er.push([s.x-s.tz*r,s.z+s.tx*r,a,a*.62,a*.8,i()*6,70+t])}for(let t=0;t<16;t++){let e=ir(24+i()*90),n=(i()<.5?-1:1)*(4+i()*16);er.push([e.x-e.tz*n,e.z+e.tx*n,.25+i()*.5,.2+i()*.25,.25+i()*.4,i()*6,140+t])}}var Nc=ud.map(i=>ne(...i)),Lc=[[-1.4,16.5],[-3.6,13.5],[-6.6,11.5],[-9.6,9.6],[-12.4,7.2]],Pn=dd.map(i=>ne(...i)).concat([[6.6,-2.6],[7.4,1.6],[7.7,6],[6.6,11],[4.4,16],[1.4,21],[-1.2,26]]),Gn=(()=>{let i=ei(1382,418,150);return{x:i[0],z:i[2],yaw:.32}})(),md=(()=>{let i=[],t=(n,s,r,a,o,c=1)=>{let l=ne(n,s,r);i.push([l[0],l[1],a,o,c])};t(243,412,60,7.6,0),t(449,450,62,7.2,1),t(1177,515,78,4.9,2),t(1655,436,47,9.2,1),t(1730,440,44,8,0),t(1290,424,156,4.6,3),t(1314,422,158,5.6,3),t(1428,416,152,5.8,3),t(1417,416,156,4.6,1,0),t(1440,415,160,4.2,0,0),t(1475,412,165,3.6,2,0),t(1262,428,160,3.4,2,0),t(1338,421,160,3.4,0,0),t(1490,462,74,3.9,2),t(1535,456,76,4.2,0),t(1580,450,78,4.4,2),t(1610,448,80,3.4,1),t(716,448,200,8.2,0,0),t(676,442,205,5.4,1,0),t(740,450,210,5,2,0),t(890,480,176,5.4,3,0),t(906,482,178,7.2,3,0),t(922,483,176,6,3,0),t(912,484,170,4,0,0);for(let n=0;n<9;n++)t(770+n*14,455+n*2.2,235,5+2.6*_s(n,1),n%3,0);t(-120,380,70,8,1),t(130,362,110,9,0,0),t(95,362,120,9,1,0);for(let[n,s,r,a]of[[-14,22,9,0],[-24,12,8,1],[16,24,8,1],[27,14,7,0],[-30,40,9,2],[8,44,9,0],[30,46,10,1],[-42,26,9,0],[46,30,9,2]])i.push([n,s,r,a,1]);let e=In(11);for(let n=0;n<5200&&i.length<900;n++){let s=-1.15+e()*2.3,r=200*Math.pow(6,e()),a=Math.sin(s)*r,o=-Math.cos(s)*r,c=bi(a/95+3,o/95,3,51),l=Math.abs(((a*.8+o*.6)/150%1+1)%1-.5),h=Math.abs(((-a*.6+o*.8)/190%1+1)%1-.5),u=Math.min(l*150,h*190)<4&&e()<.75,d=c>.63;(u||d&&e()<.9||e()<.012)&&(r>480&&e()<.45||Math.hypot(a-Gn.x,o-Gn.z)<45||nr(a,o,8).d<7||i.push([a,o,(u?3.4:5)+e()*5,e()<.1?3:e()*3|0,0]))}for(let n=0;n<260;n++){let s=1.3+e()*3.7,r=60*Math.pow(9,e()),a=Math.sin(s)*r,o=-Math.cos(s)*r;bi(a/60,o/60,2,61)<.48||nr(a,o,14).d<9||Math.hypot(a,o)<34||i.push([a,o,5+e()*5,e()*3|0,r<90?1:0])}return i.filter(n=>Hu(n[0],n[1]))})();function Qo(i,t,e){let n=1e9;for(let s=0;s<i.length-1;s++){let r=i[s],a=i[s+1],o=a[0]-r[0],c=a[1]-r[1],l=ni(((t-r[0])*o+(e-r[1])*c)/(o*o+c*c),0,1);n=Math.min(n,Math.hypot(t-r[0]-o*l,e-r[1]-c*l))}return n}var xv=(i,t)=>Qo(Pn,i,t),_v=(i,t)=>Math.min(Qo(Nc,i,t),Qo(Lc,i,t)),Ic={w:Math.round((Bt.x1-Bt.x0)/Bt.ms),h:Math.round((Bt.z1-Bt.z0)/Bt.ms)},yv=[[500,640,10.5,2.6],[430,600,12,2.4],[600,640,9.8,1.4],[330,560,16,4],[1450,545,20,7],[1560,520,28,9],[1300,540,26,7],[700,480,60,16]].map(i=>[...ne(i[0],i[1],i[2]),i[3]]);function Mv(){let{w:i,h:t}=Ic,e=new Uint8Array(i*t*4),n=Bt.ms,s=0;for(let o=0;o<t;o++)for(let c=0;c<i;c++,s+=4){let l=Bt.x0+(c+.5)*n,h=Bt.z0+(o+.5)*n,u=nr(l,h,6),d=xn(l/1.4,h/1.4,3),f=bi(l/6,h/6,2,13),g=dv+(d-.5)*.5,x=Ee(g-.42,g+.62,u.d)*(.62+.5*f);l<1&&h>-14&&u.lat<0&&(x*=me(1,1.28,Ee(1.5,3,u.d))*me(1,.8,Ee(-8,-14,h))),u.lat>0&&u.d<4.2&&h>-16&&(x*=.72);let m=Math.hypot(l,h);if(x*=me(1,.52,Ee(16,46,m)),u.d<.42){let w=Ee(.6,.74,xn(l/.55,h/.9,91)*.5+xn(u.s/2.6,3,92)*.5+.05)*Ee(.42,.1,u.d);x=Math.max(x,w*.42)}e[s]=ni(u.d/6,0,1)*255,e[s+1]=ni(x/1.6,0,1)*255,e[s+2]=255;let p=Ee(.6,.74,bi(l/5+7,h/5,2,71))*.5*Ee(2,4,u.d);for(let w of yv)p=Math.max(p,Ee(1,.35,Math.hypot(l-w[0],h-w[1])/w[2])*(.55+.45*d));h>-9.5&&l<-2.4&&(p*=0);{let w=Uu(l,h);e[s+1]*=Ee(.1,.58,w),p*=Ee(.5,.9,w)}e[s+3]=p*255}let r=[[790,730,8.3,.3],[905,822,5.35,.26],[945,846,4.95,.22],[1e3,885,4.35,.27],[742,672,10.4,.3],[858,780,6.3,.2],[760,640,12.6,.4]].map(o=>[...ne(o[0],o[1],o[2]),o[3]]),a=(o,c,l,h)=>{let u=Math.max(0,Math.floor((o-l-Bt.x0)/n)),d=Math.min(i-1,Math.ceil((o+l-Bt.x0)/n)),f=Math.max(0,Math.floor((c-l-Bt.z0)/n)),g=Math.min(t-1,Math.ceil((c+l-Bt.z0)/n));for(let x=f;x<=g;x++)for(let m=u;m<=d;m++)h((x*i+m)*4,Bt.x0+(m+.5)*n,Bt.z0+(x+.5)*n)};for(let[o,c,l]of r)a(o,c,l,(h,u,d)=>{let f=Math.hypot(u-o,d-c)/l;e[h+1]=Math.max(e[h+1],255/1.6*.46*Ee(1,.5,f))});for(let[o,c,l,,h,u]of er)l<.12||a(o,c,l+1,(d,f,g)=>{let x=(f-o)*Math.cos(u)-(g-c)*Math.sin(u),m=(f-o)*Math.sin(u)+(g-c)*Math.cos(u),p=Math.hypot(x/l,m/h),w=(p-1)*l;p<.86&&(e[d+1]=0),e[d+2]=Math.min(e[d+2],255*me(.35,1,Ee(-.1,.5,w)))});a(Ge.x,Ge.z,3.2,(o,c,l)=>{let h=Math.hypot(c-Ge.x,l-Ge.z);h<.62?e[o+1]=0:e[o+1]*=me(.6,1,Ee(.8,2.6,h)),e[o+2]=Math.min(e[o+2],255*me(.35,1,Ee(.6,2.4,h)))});for(let o=0;o<Pn.length-1;o++){let c=Pn[o],l=Pn[o+1],h=Math.hypot(l[0]-c[0],l[1]-c[1]);a((c[0]+l[0])/2,(c[1]+l[1])/2,h/2+1.2,(u,d,f)=>{let g=Qo([c,l],d,f);g<.24&&(e[u+1]=0),e[u+2]=Math.min(e[u+2],255*me(.3,1,Ee(.15,.85,g)))})}return e}var td=[[...ne(600,452,78),46,13,-.35],[...ne(1e3,455,175),70,22,-.1],[...ne(1500,440,110),46,14,.1],[...ne(700,418,330),130,40,0]];var gd=new G(-Math.sin(64*Math.PI/180)*Math.cos(27*Math.PI/180),Math.sin(27*Math.PI/180),-Math.cos(64*Math.PI/180)*Math.cos(27*Math.PI/180)).normalize(),Sv=new G(-Math.sin(39*Math.PI/180)*Math.cos(12*Math.PI/180),Math.sin(12*Math.PI/180),-Math.cos(39*Math.PI/180)*Math.cos(12*Math.PI/180)).normalize(),Te={uTime:{value:0},uSun:{value:gd},uGlow:{value:Sv},uH:{value:null},uT:{value:null},uN:{value:null},uLeaf:{value:null},uCloud:{value:null},uHgt:{value:null},uMask:{value:null},uSh0:{value:null},uSh1:{value:null},uM0:{value:new Wt},uM1:{value:new Wt},uCS:{value:td.map(i=>new re(i[0],i[1],i[2],i[3]))},uCR:{value:td.map(i=>i[4])},uWind:{value:1},uDens:{value:1},...Me},vd=`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform float uTime,uWind,uDens; uniform vec3 uSun,uGlow; uniform sampler2D uH,uT,uN,uLeaf,uHgt,uMask; uniform sampler2DShadow uSh0,uSh1; uniform mat4 uM0,uM1; uniform vec4 uCS[4]; uniform float uCR[4];
${Go}vec2 sW(vec2 p){return sO+p.x*vec2(-sD.y,sD.x)-p.y*sD;}
vec3 gV=vec3(0.);
const vec3 SUNC=vec3(1.0,.815,.545)*2.75, SKYC=vec3(.335,.47,.70)*.92, GNDC=vec3(.21,.205,.105);
float sat(float x){return clamp(x,0.,1.);}
float h11(float p){return fract(sin(p*127.1)*43758.5453);}
const vec4 NB=vec4(${Bt.x0.toFixed(1)},${Bt.z0.toFixed(1)},${(Bt.x1-Bt.x0).toFixed(1)},${(Bt.z1-Bt.z0).toFixed(1)});
float inNear(vec2 p){vec2 q=(p-NB.xy)/NB.zw;return step(0.004,q.x)*step(q.x,.996)*step(.004,q.y)*step(q.y,.996);}
float hgt(vec2 p){vec2 q=(p-NB.xy)/${Bt.hs.toFixed(2)};ivec2 i=ivec2(clamp(floor(q),vec2(0),vec2(${Qe.w-2}.,${Qe.h-2}.)));vec2 f=clamp(q-vec2(i),0.,1.);
 return mix(mix(texelFetch(uHgt,i,0).r,texelFetch(uHgt,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHgt,i+ivec2(0,1),0).r,texelFetch(uHgt,i+ivec2(1,1),0).r,f.x),f.y);}
vec3 hnor(vec2 p){ivec2 i=ivec2(clamp((p-NB.xy)/${Bt.hs.toFixed(2)}+.5,vec2(0),vec2(${Qe.w-1}.,${Qe.h-1}.)));vec2 g=texelFetch(uHgt,i,0).gb;return normalize(vec3(-g.x,1.,-g.y));}
vec4 mask(vec2 p){return textureLod(uMask,(p-NB.xy)/NB.zw,0.);}
// 丘にかかる雲の影
float cloudSh(vec2 p){float s=0.;for(int i=0;i<4;i++){vec2 d=p-uCS[i].xy;float c=cos(uCR[i]),n=sin(uCR[i]);d=vec2(d.x*c-d.y*n,d.x*n+d.y*c)/uCS[i].zw;s=max(s,smoothstep(1.15,.45,length(d)+ .35*(textureLod(uN,p*.011,0.).r-.5)));}
 s=max(s,1.25*smoothstep(3.8,1.6,length((p-vec2(-1.55,-3.3))*vec2(1.,.8))+1.2*(textureLod(uN,p*.09,0.).g-.5)));float far=smoothstep(180.,420.,length(p));s=max(s,far*smoothstep(.50,.62,textureLod(uN,p*.00105+.13,0.).r)*.8);return 1.-s*.62;}
float shTap(sampler2DShadow m,vec3 q,float r){float s=texture(m,q);s+=texture(m,q+vec3(r,r*.4,0));s+=texture(m,q+vec3(-r*.4,r,0));s+=texture(m,q+vec3(-r,-r*.4,0));s+=texture(m,q+vec3(r*.4,-r,0));return s*.2;}
float shadow(vec3 P,vec3 N,float soft){vec3 q=P+N*.035;vec4 a=uM0*vec4(q,1.);vec3 s=a.xyz;if(all(greaterThan(s,vec3(.005)))&&all(lessThan(s,vec3(.995)))){return shTap(uSh0,vec3(s.xy,s.z-.0004),soft/4096.);}
 a=uM1*vec4(P+N*.14,1.);s=a.xyz;if(all(greaterThan(s,vec3(.002)))&&all(lessThan(s,vec3(.998))))return shTap(uSh1,vec3(s.xy,s.z-.0008),1.2/4096.);return 1.;}
// 空の色（仰角と太陽の近さ）
vec3 skyCol(vec3 d){float e=max(d.y,0.);vec3 z=vec3(.032,.150,.560),m=vec3(.115,.335,.800),h=vec3(.545,.735,.925);float t=1.-exp(-e*9.);vec3 c=mix(h,m,smoothstep(0.,.62,t));c=mix(c,z,smoothstep(.10,.62,e));
 float g=max(dot(normalize(vec3(d.x,d.y*.8,d.z)),normalize(vec3(uGlow.x,uGlow.y*.8,uGlow.z))),0.);c=mix(c,vec3(1.0,.86,.62),sat(pow(g,14.)*.55+pow(g,70.)*.5)*smoothstep(.55,.05,e));return c;}
vec3 fogIt(vec3 c,vec3 P,vec3 E){vec3 v=P-E;gV=v;float d=length(v);vec3 dir=v/d;float g=pow(max(dot(normalize(dir.xz),normalize(uGlow.xz)),0.),10.);
 float k=1.-exp(-d/980.);k*=mix(1.,.80,smoothstep(1800.,6000.,d));vec3 near=vec3(.250,.390,.600),far=vec3(.300,.480,.800);vec3 f=mix(near,far,smoothstep(700.,7000.,d));f=mix(f,vec3(.98,.86,.66),g*.55);k=min(k+g*.10*smoothstep(20.,260.,d),.86);return mix(c,f,k);}
vec3 lit(vec3 alb,vec3 N,float sh,float ao){float nl=sat(dot(N,uSun)*.96+.04);return alb*(SUNC*nl*sh+mix(GNDC,SKYC,N.y*.5+.5)*ao);}
${Gu}${Bu}vec3 finish(vec3 c){c=max(c,0.);vec3 hi=.62+.38*(1.-exp(-(c-.62)/.38));c=mix(c,hi,step(.62,c));float l=dot(c,vec3(.25,.65,.10));c=max(mix(vec3(l),c,1.04),0.);
 c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));c=mix(c,c*c*(3.-2.*c),.22);c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
#ifndef SOLID
 if(sVeg<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=sVeg)discard;
#endif
 return sVeil(sInv(c));}
float edgeA(float a,float cut){float w=max(fwidth(a),1e-4);return sat((a-cut)/w+.5);}
`.replace("gl_FragCoord.xy","FC"),bv=vd.replace("dot(FC","dot(gl_FragCoord.xy"),wv=vd.replace(/\/\/SKYF[\s\S]*$/,"");function Wn(i,t,e={}){let n=new Re({glslVersion:An,uniforms:Object.assign({},Te,e.uniforms||{}),vertexShader:wv+i,fragmentShader:bv+`out vec4 oC;
`+t,side:e.side??Bn,alphaToCoverage:!!e.a2c,transparent:!!e.transparent,depthWrite:e.depthWrite??!0,depthTest:e.depthTest??!0,blending:e.blending??fi,defines:e.defines||{}});return e.a2c&&(n.blending=Gs,n.blendSrc=Vi,n.blendDst=Ar,n.blendSrcAlpha=Ar,n.blendDstAlpha=Vi),n}var Gr=new Re({glslVersion:An,vertexShader:`void main(){vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
gl_Position=projectionMatrix*modelViewMatrix*p;}`,fragmentShader:"precision highp float;out vec4 o;void main(){o=vec4(1);}",side:pe}),xd=new Re({glslVersion:An,uniforms:{uLeaf:Te.uLeaf},vertexShader:`out vec2 v;void main(){v=uv;vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
gl_Position=projectionMatrix*modelViewMatrix*p;}`,fragmentShader:"precision highp float;uniform sampler2D uLeaf;in vec2 v;out vec4 o;void main(){if(texture(uLeaf,v).a<.45)discard;o=vec4(1);}",side:pe});function ed(i,t,e,n,s,r,a){let o=[];for(let h=t;h<=e+1e-6;h+=n)o.push(h);let c=n,l=e;for(;l<r;)c*=a,l+=c,o.push(Math.min(l,r));for(c=n,l=t;l>s;)c*=a,l-=c,o.unshift(Math.max(l,s));return o}function Tv(i){let t=i.hi?.5:.8,e=i.hi?1.045:1.065,n=ed(0,-26,34,t,-1500,1500,e),s=ed(0,-112,14,t,-1600,900,e),r=n.length,a=s.length,o=new Float32Array(r*a*3),c=new Float32Array(r*a*3);for(let x=0,m=0;x<a;x++)for(let p=0;p<r;p++,m+=3)o[m]=n[p],o[m+1]=We(n[p],s[x]),o[m+2]=s[x];for(let x=0,m=0;x<a;x++)for(let p=0;p<r;p++,m+=3){let w=Math.max(0,p-1),_=Math.min(r-1,p+1),v=Math.max(0,x-1),y=Math.min(a-1,x+1),E=(o[(x*r+_)*3+1]-o[(x*r+w)*3+1])/(n[_]-n[w]),A=(o[(y*r+p)*3+1]-o[(v*r+p)*3+1])/(s[y]-s[v]),P=Math.hypot(E,1,A);c[m]=-E/P,c[m+1]=1/P,c[m+2]=-A/P}let l=new ze,h=new te(o,3),u=new te(c,3),d=Wn("out vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",`in vec3 vP,vN;
vec3 grassC(vec2 p,float d,vec3 N){float a=texture(uN,p*.0061).r,b=texture(uN,p*.027+.3).g,c=texture(uN,p*vec2(.16,.10)).b,e=texture(uN,p*vec2(.040,.022)+.2).b,f=texture(uN,p*.0017+.7).r;
 vec3 g=mix(vec3(.080,.120,.030),vec3(.235,.262,.080),sat(b*1.0+(c-.5)*1.1*exp(-d/160.)+(e-.5)*1.3));g=mix(g,vec3(.355,.315,.130),sat((a-.44)*2.4)*.62);g*=mix(1.,mix(.72,1.34,smoothstep(.34,.66,texture(uN,p*.0123+.61).r)),1.-smoothstep(200.,400.,length(p)));g=mix(g,vec3(.095,.155,.035),sat((f-.46)*3.)*.6);return g;}
void main(){vec3 E=cameraPosition;float d=distance(vP,E);vec2 p=vP.xz;vec2 sw=sW(p);float sb=sBw(sw)+(texture(uN,p*.045).g-.5)*.55*step(.001,1.-abs(sBw(sw)*2.-1.)),sA=1.;if(sPatch>.5){sA=smoothstep(.22,.78,sb)*sVeg;if(sA<.004)discard;}else{if(sIn(sw)||sb<.5)discard;}float nr=inNear(p);vec4 M=nr>.5?texture(uMask,(p-NB.xy)/NB.zw):vec4(1,.5,1,0);vec3 N=normalize(vN);
 float cs=cloudSh(p),sh=shadow(vP,N,1.6)*cs;float ao=M.b;
 vec3 g=grassC(p,d,N);
 // 畑・牧草地の区画（谷だけ）
 float far=smoothstep(230.,420.,length(p));vec2 r=vec2(p.x*.8+p.y*.6,-p.x*.6+p.y*.8)/vec2(150.,190.);float id=h11(floor(r.x)*7.3+floor(r.y)*3.1);g=mix(g,g*mix(vec3(.62,.86,.72),vec3(1.55,1.28,1.1),id),far*.85);
 float bt=texture(uN,p*.31).g;g=mix(g,g*vec3(.66,.62,.55),nr*smoothstep(3.,1.6,M.r*6.)*smoothstep(60.,10.,d));vec3 gN=normalize(N+vec3(texture(uN,p*.21).r-.5,0,texture(uN,p*.21+.4).r-.5)*.7);
 // 近い草の下は暗い株元
 float under=smoothstep(.10,.45,M.g*1.6)*nr*smoothstep(150.,30.,d);vec3 gc=mix(g,g*vec3(.40,.44,.40),under*smoothstep(60.,8.,d)*.9);
 float wrap=sat(dot(gN,uSun)*.62+.38);vec3 V=normalize(E-vP);float tr=pow(sat(dot(-V,uSun)),3.)*.35;
 vec3 cg=gc*(SUNC*(wrap*.92+tr)*sh+mix(GNDC,SKYC,.85)*ao*mix(1.,.55,under));
 // 道
 float lat=M.r*6.;vec2 ru=p*.42;vec2 e=vec2(1./1024.,0.);float h0=texture(uH,ru).g,hx=texture(uH,ru+e.xy).g,hz=texture(uH,ru+e.yx).g;float h2=texture(uH,p*1.35+.37).g,h2x=texture(uH,p*1.35+.37+e.xy).g,h2z=texture(uH,p*1.35+.37+e.yx).g;
 float nf=smoothstep(34.,5.,d);vec3 rN=normalize(N+vec3((h0-hx)*13.+(h2-h2x)*8.,0,(h0-hz)*13.+(h2-h2z)*8.)*nf);float t=texture(uT,ru).g,t2=texture(uT,p*1.35+.37).g,m1=texture(uN,p*.11).r,m2=texture(uN,p*.037).g;
 vec3 dc=mix(vec3(.330,.240,.170),vec3(.640,.500,.375),sat(.30+(m1-.5)*1.5+(m2-.5)*.7+(t-.4)*.35+(t2-.4)*.25));float peb=smoothstep(.40,.50,h0),pb2=smoothstep(.40,.50,h2);vec3 pc=mix(vec3(.17,.135,.105),vec3(.46,.365,.28),t);dc=mix(dc,pc,peb*.85*nf);dc=mix(dc,mix(vec3(.17,.135,.105),vec3(.46,.36,.27),t2),pb2*.62*nf);
 float rut=exp(-pow((lat-.62)/.30,2.));dc*=mix(.90,1.10,rut);dc=mix(dc,vec3(.17,.135,.07),smoothstep(.95,1.6,lat)*.5);dc=mix(dc,vec3(.15,.13,.06),smoothstep(.22,.0,lat)*.40*m1);
 float cav=mix(1.,.62+.9*h0,nf);vec3 cr=lit(dc,rN,mix(.10,1.,sh),ao)*cav*1.04;
 float ed=1.36+(texture(uN,p*.23).g-.5)*1.15+(h0-.35)*.5;float rk=nr*(1.-smoothstep(ed-.22,ed+.26,lat))*mix(1.,.62,smoothstep(40.,120.,d));
 vec3 c=mix(cg,cr,rk);oC=vec4(finish(fogIt(c,vP,E)),sA);}`,{defines:{SOLID:1}}),f=Br=d,g=24;for(let x=0;x<a-1;x+=g)for(let m=0;m<r-1;m+=48){let p=[],w=Math.min(a-1,x+g),_=Math.min(r-1,m+48),v=new $e;for(let A=x;A<w;A++)for(let P=m;P<_;P++){let S=A*r+P;p.push(S,S+r,S+1,S+1,S+r,S+r+1)}for(let A=x;A<=w;A++)for(let P=m;P<=_;P++){let S=(A*r+P)*3;v.expandByPoint(new G(o[S],o[S+1],o[S+2]))}let y=new ue;y.setAttribute("position",h),y.setAttribute("normal",u),y.setIndex(p),y.boundingBox=v,y.boundingSphere=v.getBoundingSphere(new rn);let E=new le(y,d);E.renderOrder=5,l.add(E)}return l.userData.count=(r-1)*(a-1)*2,l}function Ev(){let i=new Fi(2,2),t=Wn("out vec3 vD;uniform mat4 uInvPV;void main(){vec4 a=uInvPV*vec4(position.xy,1.,1.);vD=a.xyz/a.w-cameraPosition;gl_Position=vec4(position.xy,1.,1.);}",`in vec3 vD;uniform sampler2D uCloud;
void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);float az=atan(d.x,-d.z)/6.2831853,el=degrees(asin(clamp(d.y,-1.,1.)));vec2 uv=vec2(az+.5,1.-(62.-el)/64.);
 vec2 dx=dFdx(uv),dy=dFdy(uv);if(abs(dx.x)>.5)dx.x-=sign(dx.x);if(abs(dy.x)>.5)dy.x-=sign(dy.x);vec4 k=textureGrad(uCloud,uv,dx,dy);if(uv.y<0.||uv.y>1.)k.a=0.;k.a*=smoothstep(62.,46.,el);
 vec3 kc=pow(k.rgb,vec3(2.2))*1.25;kc=pow(kc,vec3(1.25))*vec3(.83,.86,.93);float g=pow(max(dot(normalize(d.xz),normalize(uGlow.xz)),0.),8.);kc=mix(kc,kc*vec3(1.10,1.0,.86),.5+g*.5);kc=mix(kc,vec3(1.,.90,.72),g*.35);
 float hz=exp(-max(el-1.,0.)/3.6);kc=mix(kc,mix(vec3(.56,.72,.90),vec3(1.,.9,.72),g*.8),hz*.62);c=mix(c,kc,k.a*mix(1.,.72,hz)*.97);
 float s=max(dot(d,uGlow),0.);c+=vec3(1.,.82,.5)*(pow(s,900.)*1.6+pow(s,120.)*.45);gV=d*1e6;oC=vec4(finish(c),1.);}`,{defines:{SOLID:1},depthWrite:!1,depthTest:!0,uniforms:{uInvPV:{value:new Wt},uCloud:Te.uCloud}}),e=new le(i,t);return e.frustumCulled=!1,e.renderOrder=50,e}var Av=[{d:9e3,dp:2600,c:0,p:[[-200,338],[0,332],[120,338],[250,336],[320,337],[390,329],[450,345],[530,338],[590,341],[640,335],[690,327],[745,333],[800,345],[850,337],[905,344],[960,350],[1040,352],[1300,350],[1500,334],[1600,327],[1672,324],[1850,330]]},{d:6200,dp:2100,c:1,p:[[-200,362],[200,368],[430,371],[560,366],[700,369],[840,372],[905,367],[950,358],[1e3,349],[1045,340],[1085,331],[1115,321],[1150,314],[1180,324],[1215,319],[1250,326],[1300,332],[1350,326],[1400,336],[1440,326],[1500,336],[1570,333],[1640,340],[1700,336],[1850,345]]},{d:3600,dp:1300,c:2,p:[[-200,385],[300,390],[520,384],[620,381],[720,384],[800,390],[870,384],[950,376],[1010,370],[1080,366],[1150,358],[1215,351],[1270,341],[1320,334],[1370,341],[1420,349],[1480,352],[1560,358],[1620,352],[1700,356],[1850,362]]},{d:2150,dp:700,c:3,p:[[-200,392],[250,396],[500,394],[640,396],[760,391],[830,385],[900,380],[980,386],[1060,390],[1160,384],[1260,379],[1340,376],[1440,380],[1540,383],[1672,380],[1850,384]]}];function Cv(i){let t=new ze,e=Wn("in vec2 aK;out vec3 vP,vN;out vec2 vK;void main(){vP=position;vN=normal;vK=aK;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",`in vec3 vP,vN;in vec2 vK;void main(){vec3 N=normalize(vN);float n=texture(uN,vP.xz*.00052+vec2(0,vP.y*.0009)).r,n2=texture(uN,vP.xz*.0019+vec2(vP.y*.002,0)).g*.6+texture(uN,vP.xz*.0061+vec2(vP.y*.006,0)).g*.4;N=normalize(N+vec3(n-.5,0,n2-.5)*2.4);
 float rock=smoothstep(.40,.62,(1.-N.y)*1.05+(n2-.5)*.7+vK.y*.30-.10);vec3 a=mix(vec3(.095,.125,.060),vec3(.40,.37,.34),rock*step(vK.x,2.5)*.95);a=mix(a,vec3(.045,.085,.030),smoothstep(.55,.66,texture(uN,vP.xz*.0031).g)*(1.-rock)*.75);a*=mix(1.,.8+.6*n,.8);
 float cs=1.-.40*smoothstep(.50,.60,texture(uN,vP.xz*.00021+.41).r);vec3 c=lit(a,N,cs,1.);c=mix(c*1.15,fogIt(c,vP,cameraPosition),.80);oC=vec4(finish(c),1.);}`,{defines:{SOLID:1}}),n=Math.cos(Jo),s=Math.sin(Jo);return Av.forEach((r,a)=>{let o=r.p.map(([p,w])=>{let _=(p-od/2)/1057,v=(ld/2-w)/1057,y=v*n-s,E=n+v*s;return[Math.atan2(_,E),y/Math.hypot(_,E)]}),c=i.hi?900:560,l=i.hi?26:18,h=c+1,u=new Float32Array(h*(l+1)*3),d=new Float32Array(h*(l+1)*2),f=[],g=a==3?-30:-34;for(let p=0;p<=c;p++){let w=-Math.PI+p/c*Math.PI*2,_,v=o[0][0],y=o[o.length-1][0],E=Math.cos(w)*3.1,A=Math.sin(w)*3.1,P=.006+[.05,.052,.032,.01][a]*bi(E*1.3+a*9,A*1.3,4,71+a)*1.1;if(w<=v||w>=y)_=P;else{let b=0;for(;o[b+1][0]<w;)b++;let R=(w-o[b][0])/(o[b+1][0]-o[b][0]),L=R*R*(3-2*R)*.5+R*.5;_=me(o[b][1],o[b+1][1],L),_+=(bi(w*46,a*3,4,81)-.5)*[.0042,.0052,.0036,.0016][a];let D=Math.min(w-v,y-w);_=me(P,_,Ee(0,.12,D))}let S=_*r.d;for(let b=0;b<=l;b++){let R=b/l,L=R<.8?R/.8:1+(R-.8)*1.2,D=r.d-r.dp*(1-L),I=Math.sin(w)*D,N=-Math.cos(w)*D,O=R<.8?Math.pow(L,1.35):1-(R-.8)*2.2,X=r.dp*.42,B=1-Math.abs(2*bi(I/X,N/X,4,91+a)-1)*1.9,Q=(S-g)*.62*Math.sin(Math.min(1,O)*Math.PI)*1,j=g+(S-g)*O+(B-.55)*Q*(R<.8?1:0)-(b==0?60:0),st=b*h+p;u[st*3]=I,u[st*3+1]=j,u[st*3+2]=N,d[st*2]=r.c,d[st*2+1]=O,p<c&&b<l&&f.push(st,st+1,st+h,st+1,st+h+1,st+h)}}let x=new ue;x.setAttribute("position",new te(u,3)),x.setAttribute("aK",new te(d,2)),x.setIndex(f),x.computeVertexNormals();{let p=x.attributes.normal,w=0;for(let _=0;_<p.count;_++)w+=p.getY(_);if(w<0)for(let _=0;_<p.array.length;_++)p.array[_]*=-1}e.side=pe;let m=new le(x,e);m.renderOrder=20,m.frustumCulled=!1,t.add(m)}),t}var nd=`in vec4 iO;in vec4 aB;out vec3 vP,vC,vN;out vec4 vS;
#include_wind
void main(){vec2 tile=modelMatrix[3].xz;float sz=TILE;vec2 o=iO.xy;float hh=h11(tile.x*.731+tile.y*1.913+3.7);if(hh>.5)o=vec2(o.y,1.-o.x);if(fract(hh*7.)>.5)o=1.-o;vec2 r=tile+o*sz;
 float R1=fract(iO.z+hh*13.1),R2=fract(iO.w+hh*5.7);vec4 M=mask(r);float d=distance(vec3(r.x,cameraPosition.y,r.y),cameraPosition);
 float n1=textureLod(uN,r*.027+.3,0.).g,n2=textureLod(uN,r*.0061,0.).r,n3=textureLod(uN,r*.19,0.).g;
 float g=M.g*1.6*inNear(r);float keep=KEEP;
 float fade=smoothstep(FAR,FAR*.80,d+R1*FAR*.12)*(NEARD<.01?1.:smoothstep(NEARD*.72,NEARD+.001,d+R1*NEARD*.10));
 keep*=step(.02,fade);
 float H=g*HGT*(.62+.62*R2)*(.72+.65*n1)*mix(.6,1.,fade);H*=keep*sGrass;
 if(H<.03){gl_Position=vec4(2.,2.,2.,1.);vP=vC=vN=vec3(0);vS=vec4(0);return;}
 float an=R1*6.2831853+aB.w*6.2831853,ca=cos(an),sa=sin(an);
 vec3 b=position;b.x*=WID;float t=aB.x;
 vec2 side=vec2(ca,sa),fw=vec2(-sa,ca);vec2 q=r+aB.yz*SPR*(.7+.6*R2);
 float lean=(b.z)*H;float gy=hgt(q);vec3 P=vec3(q.x+side.x*b.x+fw.x*lean,gy+b.y*H,q.y+side.y*b.x+fw.y*lean);
 // 風：大きなうねり＋細かい揺れ
 float gust=textureLod(uN,r*.017-uTime*vec2(.021,-.008),0.).r;float w=(gust-.30)*1.25+.10*sin(uTime*2.3+r.x*1.7+r.y*1.1+R1*6.)*(.5+gust);w*=uWind;vec2 wd=vec2(.93,.36);float k=t*t*H;P.xz+=wd*w*k*.75;P.y-=abs(w)*k*.22;
 vec3 T=hnor(r);vec3 bn=normalize(vec3(fw.x,.55,fw.y));vec3 V=normalize(cameraPosition-P);if(dot(bn.xz,V.xz)<0.)bn.xz=-bn.xz;vN=normalize(mix(bn,T,mix(.55,.88,smoothstep(4.,40.,d)))+vec3(side.x,0,side.y)*position.x*2.);
 vec3 c1=mix(vec3(.066,.120,.018),vec3(.215,.258,.044),sat(n1*1.25-.12+(R2-.5)*.55));c1=mix(c1,vec3(.375,.330,.095),sat((n2-.44)*2.4)*.55+step(.86,R1)*.35);c1=mix(c1,vec3(.045,.100,.022),step(R2,.22)*.5);
 vec3 tipc=mix(c1*1.40,vec3(.50,.43,.20),.18+.42*M.a+step(.8,R2)*.15);float big=textureLod(uN,r*.0123+.61,0.).r;c1*=mix(.76,1.36,smoothstep(.34,.66,big))*(1.+.30*M.a);vC=mix(c1*mix(vec3(.50,.58,.5),vec3(.85,.9,.8),smoothstep(10.,60.,d)),tipc,smoothstep(.15,1.,t));
 float ao=mix(mix(mix(.62,.10,smoothstep(.05,.34,H)),.74,smoothstep(6.,55.,d)),1.,pow(t,.9));vP=P;vS=vec4(shadow(P,vec3(0,1,0),2.5)*cloudSh(r),ao*mix(.6,1.,M.b),t,M.a);
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,id=`in vec3 vP,vC,vN;in vec4 vS;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float nl=sat(dot(N,uSun)*.60+.40);float tr=pow(sat(dot(-V,uSun)*.5+.5),4.)*.95*vS.z;float sp=pow(sat(dot(N,normalize(uSun+V))),18.)*.10*vS.z;
 vec3 c=vC*(SUNC*(nl*.90*mix(.30,1.,vS.z)+tr*vec3(1.05,1.05,.55))*vS.x*mix(vS.y,1.,.35)+mix(GNDC,SKYC,.86)*vS.y*1.02)+SUNC*sp*vS.x*.35;oC=vec4(finish(fogIt(c,vP,cameraPosition)),1.);}`;function $o(i,t,e,{w:n=.0075,bend:s=.55,fan:r=1}={}){let a=[],o=[],c=[];for(let l=0;l<i;l++){let h=e(),u=(e()-.5)*2*r,d=(e()-.5)*2*r,f=.55+.55*e(),g=s*(.25+1*e()),x=n*(.7+.6*e()),m=a.length/3;for(let p=0;p<=t;p++){let w=p/t,_=w*g*1.5,v=f*(Math.sin(_)/(g*1.5||1)),y=f*((1-Math.cos(_))/(g*1.5||1)),E=x*Math.pow(1-w,.62)*(w<.2?.75+w*1.25:1);p<t?(a.push(-E,v,y,E,v,y),o.push(w,u,d,h,w,u,d,h)):(a.push(0,v,y),o.push(w,u,d,h))}for(let p=0;p<t;p++){let w=m+p*2;p<t-1?c.push(w,w+1,w+2,w+1,w+3,w+2):c.push(w,w+1,w+2)}}return{P:a,B:o,I:c}}function Rv(i){let t=[],e=[],n=[],s=(a,o)=>{let c=t.length/3;for(let l of a)t.push(...l),e.push(o,0,0,0);a.length==3?n.push(c,c+1,c+2):n.push(c,c+1,c+2,c+1,c+3,c+2)},r=a=>[0,Math.sin(a*.95)/.95,(1-Math.cos(a*1.35))/1.35*1.25];for(let a=0;a<5;a++){let o=r(a/6.2),c=r((a+1)/6.2);s([[-.0032,o[1],o[2]],[.0032,o[1],o[2]],[-.0026,c[1],c[2]],[.0026,c[1],c[2]]],.25+a*.1)}for(let a=0;a<44;a++){let o=a/43,c=.66+.36*o,l=r(c),h=.066*Math.sin(Math.PI*Math.min(1,o*.82+.16))+.012,u=a*2.4,d=Math.cos(u)*.55,f=Math.sin(u)*.35,g=.0078;s([[l[0]-g,l[1],l[2]],[l[0]+g,l[1],l[2]+.004],[l[0]+d*h,l[1]+h*.72,l[2]+h*.75+f*h]],1)}return{P:t,B:e,I:n}}var tr=(i,t,e,n,s,r,a)=>({tile:i,near:t,far:e,D:{TILE:i.toFixed(1),NEARD:t.toFixed(2),FAR:e.toFixed(1),HGT:n.toFixed(3),WID:s.toFixed(2),SPR:r.toFixed(3),KEEP:a}});function Pv(i){let t=In(4),e=new ze,n=i.grass,s=[],r=(d,f,g,x=id,m=nd)=>{let p=Math.round(g*d.tile*d.tile),w=new ki;w.setAttribute("position",new Ht(f.P,3)),w.setAttribute("aB",new Ht(f.B,4)),w.setIndex(f.I);let _=new Float32Array(p*4),v=Math.ceil(Math.sqrt(p));for(let E=0;E<p;E++)_[E*4]=(E%v+t())/v,_[E*4+1]=((E/v|0)+t())/v,_[E*4+2]=t(),_[E*4+3]=t();for(let E=p-1;E>0;E--){let A=t()*(E+1)|0;for(let P=0;P<4;P++){let S=_[E*4+P];_[E*4+P]=_[A*4+P],_[A*4+P]=S}}w.setAttribute("iO",new an(_,4)),w.instanceCount=p;let y=Wn(m.replace("#include_wind",""),x,{side:pe,defines:d.D});s.push({...d,g:w,m:y,N:p,tris:f.I.length/3*p,pool:[],used:0})},a=i.hi?1:.62,o=i.hi?1:1.45;r(tr(4,0,11*a,.56,o,.1,"step(R1,.35+g*1.4)"),$o(8,4,t,{w:.0092,bend:1}),46*n),r(tr(8,9*a,30*a,.56,o,.16,"step(R1,.25+g*1.6)"),$o(8,2,t,{w:.015,bend:.9}),17*n),r(tr(14,25*a,74*a,.6,o,.34,"step(R1,.3+g*1.8)"),$o(8,2,t,{w:.03,bend:.8}),4.2*n),r(tr(30,62*a,165*a,.66,o,.85,"step(R1,.3+g*1.8)"),$o(8,1,t,{w:.085,bend:.8}),.95*n);let c=nd.replace("vec3 c1=mix","an=1.9+(R1-.5)*1.5;vec3 c1=mix").replace("float an=R1*6.2831853+aB.w*6.2831853","float an=4.75+(R1-.5)*1.3"),l=id.replace("+tr*vec3(1.05,1.05,.55)","+tr*.35").replace("vC*(SUNC","mix(vC,mix(vec3(.20,.145,.07),vec3(.43,.315,.175),vS.z),smoothstep(.72,.98,vS.z))*(SUNC");r(tr(4,0,34*a,1.02,1,.02,"step(R1,M.a*.80+.006)*step(.25,g)*step(3.6,d)"),Rv(t),15*n,l,c),r(tr(12,26*a,78*a,1.05,2.6,.02,"step(R1,M.a*.55+.008)*step(.2,g)"),(()=>{let d=[],f=[],g=[];for(let x=0;x<3;x++){let m=(x-1)*.22,p=d.length/3;d.push(-.0075,.74,.16,.0075,.74,.16,.012,.96,.4);for(let w=0;w<3;w++)f.push(w<2?.9:1,m,x*.2-.2,x*.1);g.push(p,p+1,p+2)}return{P:d,B:f,I:g}})(),1.9*n,l,c);let h=new $e,u=new G;return{grp:e,update:(d,f)=>{let g=0,x=0;for(let m of s){m.used=0;let p=m.tile,w=d.x,_=d.z,v=m.far,y=Math.floor((w-v)/p),E=Math.floor((w+v)/p),A=Math.floor((_-v)/p),P=Math.floor((_+v)/p);for(let S=A;S<=P;S++)for(let b=y;b<=E;b++){let R=b*p,L=S*p;if(R+p<Bt.x0||R>Bt.x1||L+p<Bt.z0||L>Bt.z1)continue;let D=Math.max(R-w,0,w-R-p),I=Math.max(L-_,0,_-L-p);if(Math.hypot(D,I)>v)continue;let N=Math.max(w-R,R+p-w),O=Math.max(_-L,L+p-_);if(Math.hypot(N,O)<m.near*.62)continue;let X=Iv(R,L,p);if(h.min.set(R-.6,X[0]-.3,L-.6),h.max.set(R+p+.6,X[1]+1.2,L+p+.6),!f.intersectsBox(h))continue;let B=m.pool[m.used];B||(B=new le(m.g,m.m),B.frustumCulled=!1,B.matrixAutoUpdate=!1,B.renderOrder=1,m.pool.push(B),e.add(B)),B.matrix.makeTranslation(R,0,L),B.matrixWorldNeedsUpdate=!0,B.visible=!0,m.used++,g+=m.tris,x++}for(let S=m.used;S<m.pool.length;S++)m.pool[S].visible=!1}e.userData.tris=g,e.userData.draws=x},warm:d=>{for(let f of s)for(;f.pool.length<d;){let g=new le(f.g,f.m);g.frustumCulled=!1,g.matrixAutoUpdate=!1,g.renderOrder=1,g.visible=!1,f.pool.push(g),e.add(g)}},rings:s,density:d=>{for(let f of s)f.g.instanceCount=Math.max(1,Math.round(f.N*d))}}}var sd=new Map;function Iv(i,t,e){let n=e*1e7+(i+500)*2e3+t,s=sd.get(n);if(!s){let r=1e9,a=-1e9;for(let o=0;o<=4;o++)for(let c=0;c<=4;c++){let l=We(i+c*e/4,t+o*e/4);r=Math.min(r,l),a=Math.max(a,l)}s=[r,a],sd.set(n,s)}return s}var $t=(i,t,e)=>new G(i,t,e),_d=class{constructor(){this.P=[],this.N=[],this.U=[],this.K=[],this.I=[]}tube(i,t,e,n=0,s=null){let r=i.length,a=0,o=$t(0,0,1),c=this.P.length/3;for(let l=0;l<r;l++){let h=i[Math.min(r-1,l+1)].clone().sub(i[Math.max(0,l-1)]).normalize();l&&(a+=i[l].distanceTo(i[l-1]));let u=$t().crossVectors(o,h).normalize(),d=$t().crossVectors(h,u);o=d.clone();for(let f=0;f<=e;f++){let g=f/e*Math.PI*2,x=Math.cos(g),m=Math.sin(g),p=t[l]*(s?s(l/(r-1),g,i[l]):1),w=u.clone().multiplyScalar(x).addScaledVector(d,m),_=i[l].clone().addScaledVector(w,p);this.P.push(_.x,_.y,_.z),this.N.push(w.x,w.y,w.z),this.U.push(f/e*Math.max(1,Math.round(t[0]*6.28/1.3)),a/1.5),this.K.push(n)}}for(let l=0;l<r-1;l++)for(let h=0;h<e;h++){let u=c+l*(e+1)+h;this.I.push(u,u+1,u+e+1,u+1,u+e+2,u+e+1)}}geo(i){let t=new ue;if(t.setAttribute("position",new Ht(this.P,3)),t.setAttribute("normal",new Ht(this.N,3)),t.setAttribute("uv",new Ht(this.U,2)),t.setAttribute("aM",new Ht(this.K,1)),t.setIndex(this.I),i){let e=t.attributes.normal.array.slice();t.computeVertexNormals();let n=t.attributes.normal.array,s=0;for(let r=0;r<n.length;r++)s+=n[r]*e[r];if(s<0)for(let r=0;r<n.length;r++)n[r]*=-1}return t}},yd=class{constructor(){this.P=[],this.N=[],this.U=[],this.L=[],this.I=[]}add(i,t,e,n,s,r,a,o,c=!1,l=null){let h=$t().crossVectors(t,e).normalize(),u=this.P.length/3,d=r%2*.5,f=r<2?.5:0,g=c?0:-s/2;for(let[x,m]of[[-1,0],[1,0],[1,1],[-1,1]]){let p=i.clone().addScaledVector(h,x*n/2).addScaledVector(t,g+m*s);if(c&&m&&p.addScaledVector(e,-s*.1),this.P.push(p.x,p.y,p.z),l){let w=p.clone().sub(l).normalize().multiplyScalar(.8).addScaledVector(a,.45).normalize();this.N.push(w.x,w.y,w.z)}else this.N.push(a.x,a.y,a.z);this.U.push(d+(x>0?.494:.006),f+(m?.494:.006)),this.L.push(...o)}this.I.push(u,u+1,u+2,u,u+2,u+3)}geo(){let i=new ue;return i.setAttribute("position",new Ht(this.P,3)),i.setAttribute("normal",new Ht(this.N,3)),i.setAttribute("uv",new Ht(this.U,2)),i.setAttribute("aL",new Ht(this.L,3)),i.setIndex(this.I),i}},Md=`
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
`,Sd=()=>Wn(`in float aM;out vec3 vP,vN,vT;out vec2 vU;out float vM;void main(){${Md}vec4 p=M*vec4(position,1.);vP=p.xyz;vN=normalize(mat3(M)*normal);vU=uv;vM=aM;gl_Position=projectionMatrix*viewMatrix*p;}`,`in vec3 vP,vN;in vec2 vU;in float vM;void main(){vec3 N=normalize(vN);float d=distance(vP,cameraPosition);float h=texture(uH,vU).b,t=texture(uT,vU).b;vec2 dh=vec2(texture(uH,vU+dFdx(vU)).b,texture(uH,vU+dFdy(vU)).b)-h;vec3 px=dFdx(vP),py=dFdy(vP);vec3 r1=cross(py,N),r2=cross(N,px);float det=dot(px,r1);vec3 gr=sign(det)*(dh.x*r1+dh.y*r2);float nf=smoothstep(30.,6.,d);N=normalize(abs(det)*N-gr*.026*nf);
 vec3 c=mix(vec3(.040,.032,.024),vec3(.250,.215,.165),smoothstep(-.05,1.15,h*.55+t*.6));c=mix(c,vec3(.26,.24,.17),smoothstep(.52,.75,t)*.35);
 c*=.62+.85*texture(uN,vU*.37).g;c=mix(c,vec3(.20,.215,.15),smoothstep(.55,.72,texture(uN,vU*.9+.3).g)*.6);float mn=texture(uN,vP.xz*.6+vP.y*.45).g;float hm=vP.y-vM;float moss=vM<-50.?0.:sat((.95-hm)*.95+(mn-.5)*2.1+ (N.y)*.5-.12);vec3 mc=mix(vec3(.052,.080,.010),vec3(.215,.225,.028),texture(uN,vP.xy*2.7+vP.z).g*1.1-.05);c=mix(c,mc,smoothstep(.35,.75,moss)*.92);
 float sh=shadow(vP,N,2.);vec3 V=normalize(cameraPosition-vP);float rim=pow(1.-sat(dot(normalize(vN),V)),3.)*sat(dot(-V,uGlow));vec3 o=lit(c,N,sh,mix(.62,1.,smoothstep(.1,.5,h)))+c*SUNC*rim*.9;oC=vec4(finish(fogIt(o,vP,cameraPosition)),1.);}`),bd=i=>Wn(`in vec3 aL;out vec3 vP,vN,vL;out vec2 vU;void main(){${Md}vec4 p=M*vec4(position,1.);float w=uWind;float s1=sin(uTime*1.3+p.x*.35+p.z*.27),s2=sin(uTime*3.1+aL.z*31.+p.y*2.);p.xyz+=vec3(.030*s1+.012*s2,.010*s2,.014*s1)*w*${i?"1.1":"1.8"};vP=p.xyz;vN=normalize(mat3(M)*normal);vU=uv;vL=aL;
#ifdef USE_INSTANCING
vL.z=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);
#endif
gl_Position=projectionMatrix*viewMatrix*p;}`,`in vec3 vP,vN,vL;in vec2 vU;void main(){vec4 t=texture(uLeaf,vU);float d=distance(vP,cameraPosition);float a=edgeA(t.a*(1.+smoothstep(25.,220.,d)*.55),.46);if(a<.03)discard;vec3 N=normalize(vN);vec3 V=normalize(cameraPosition-vP);
 vec3 c=mix(vec3(.024,.050,.010),vec3(.122,.156,.030),t.r*.75+vL.x*.70-.28);${i?"":"c*=.52+.72*t.r;"}c=mix(c,vec3(.24,.225,.03),smoothstep(.80,1.,vL.x)*.40);${i?"":"c=mix(c*vec3(.72,.86,.92),c*vec3(1.2,1.06,.9),vL.z);"}
 float sh=shadow(vP+uSun*.10,N,3.);float nl=sat(dot(N,uSun)*.72+.28);float tr=pow(sat(dot(-V,uSun)*.55+.45),3.);float gl=pow(sat(dot(-V,uGlow)),6.);
 vec3 o=c*(SUNC*sh*(nl*.92+tr*${i?".85":".30"}*vec3(1.12,1.10,.40))+mix(GNDC,SKYC,N.y*.5+.5)*mix(.38,1.,vL.y))*mix(.45,1.,vL.y);o+=c*SUNC*vec3(1.3,1.05,.4)*gl*${i?".42":".22"};${i?"":"o*=mix(cloudSh(vP.xz),1.,.35)*mix(.40,1.,smoothstep(-.35,.25,dot(N,V)));"}
 oC=vec4(finish(fogIt(o,vP,cameraPosition)),a);}`,{side:pe,a2c:!0});function Nv(i){let t=In(21),e=new _d,n=new yd,s=We(Ge.x,Ge.z),r=(v,y,E)=>$t(...ei(v,y,E)),a=(v,y)=>new _i(v,!1,"centripetal").getPoints(y),o=6.3,c=$t(Ge.x,s-.25,Ge.z),l=a([c,$t(Ge.x+.02,s+.15,Ge.z),r(52,450,o),r(78,300,o),r(112,190,o),r(140,90,o-.05),r(150,-40,o-.1),r(128,-220,o),r(160,-420,o+.1),r(140,-640,o)],44),h=l.map((v,y)=>{let E=v.y-s;return E<0?.62:Math.max(.012,.345*Math.pow(Math.max(0,1-E/8.3),.62)+.3*Math.exp(-E*3.2))}),u=(v,y,E)=>{let A=Math.max(0,E.y-s);return 1+Math.exp(-A*2.6)*(.26*Math.pow(Math.abs(Math.sin(y*2.5+.6)),2)+.1*Math.sin(y*7+1))+.035*Math.sin(y*5+A*2)+.02*Math.sin(y*11-A*5)};e.tube(l,h,i.hi?40:24,s,u);let d=[],f=(v,y,E,A=10,P=26)=>{let S=a(v,P);return e.tube(S,S.map((b,R)=>me(y,E,Math.pow(R/P,.75))),A,-100),d.push(S),S};f([r(118,178,o),r(190,138,o-.1),r(262,112,o-.3),r(380,96,o-.5),r(470,70,o-.6),r(575,50,o-.7),r(690,44,o-.7),r(815,12,o-.6)],.155,.012,14,34),f([r(430,82,o-.55),r(490,118,o-.4),r(545,150,o-.3),r(592,172,o-.2)],.045,.008),f([r(300,106,o-.35),r(345,60,o-.7),r(420,10,o-1),r(500,-50,o-1.2)],.06,.01),f([r(135,110,o),r(205,40,o+.3),r(290,-30,o+.5),r(420,-120,o+.6),r(560,-170,o+.7)],.13,.015,12,30),f([r(108,215,o),r(60,90,o+.1),r(25,0,o),r(-60,-120,o-.1),r(-190,-230,o)],.15,.015,12,30),f([r(150,150,o-.05),r(220,178,o+.5),r(300,192,o+1),r(372,188,o+1.4)],.05,.008),f([r(96,240,o+.1),r(150,215,o+.9),r(195,218,o+1.6),r(260,205,o+2.1)],.05,.008),f([r(690,44,o-.7),r(730,80,o-.7),r(745,118,o-.7)],.02,.006,6,10);for(let v=0;v<24;v++){let y=26+(v*.72|0),E=l[y],A=v*2.4+t(),P=(3.9-2.6*v/24)*(.8+.4*t()),S=.35+t()*.9;f([E,E.clone().add($t(Math.cos(A)*P*.4,S*.5,Math.sin(A)*P*.4)),E.clone().add($t(Math.cos(A+.25)*P,S,Math.sin(A+.25)*P))],.075,.01,7,14)}let g=$t(Ge.x+.4,s+6,Ge.z),x=$t(1,0,0),m=(v,y,E,A)=>{let P=Math.max(3,Math.round(E/.058*A)),S=[],b=y.clone(),R=v.clone();for(let L=0;L<=5;L++)S.push(R.clone()),b.add($t((t()-.5)*.35,(t()-.5)*.25-.07,(t()-.5)*.35)).normalize(),R.addScaledVector(b,E/5);e.tube(S,S.map((L,D)=>me(.0095,.003,D/5)),4,-100);for(let L=0;L<P;L++){let D=(L+t())/P,I=Math.min(4,D*5|0),N=S[I].clone().lerp(S[I+1],D*5-I),O=$t((t()-.5)*1.9,(t()-.62)*1.25,(t()-.5)*1.9).add(b.clone().multiplyScalar(.7)).normalize(),X=$t(t()-.5,.55+t()*.8,t()-.5).cross(O).cross(O).negate().normalize(),B=.165+t()*.085,Q=N.clone().sub(g).normalize().multiplyScalar(.6).add(X.clone().multiplyScalar(X.y<0?-.55:.55)).add($t(0,.25,0)).normalize();n.add(N,O,X,B,B*1.12,t()<.5?0:1,Q,[t(),.62+.38*t(),t()],!0)}};d.forEach((v,y)=>{let E=y<8,A=v.length,P=(E&&y==0,1);for(let S=Math.round(A*(y==0?.3:y<8?.22:.35));S<A;S+=P){let b=v[S],R=v[Math.min(A-1,S+1)].clone().sub(v[Math.max(0,S-1)]).normalize(),L=E?t()<.72?1:0:2;for(let D=0;D<L;D++){let I=R.clone().multiplyScalar(.45).add($t((t()-.5)*1.7,(t()-(E?.5:.42))*1.35,(t()-.5)*1.9)).normalize();m(b,I,(E?.28:.45)+t()*.42,E?1:.85)}}m(v[A-1],v[A-1].clone().sub(v[A-3]).normalize(),.35,1.2)});for(let v=0;v<46;v++){let y=l[26+(t()*18|0)];m(y,$t(t()-.5,t()*.5,t()-.5).normalize(),.8+t()*.6,.8)}for(let v=8;v<d.length;v++){let y=d[v],E=y.length;for(let A=Math.round(E*.45);A<E;A++)for(let P=0;P<2;P++){let S=$t(t()-.5,t()-.4,t()-.5).multiplyScalar(.75),b=y[A].clone().add(S);if(b.y<s+4.6)continue;let R=$t(t()-.5,t()*.8,t()-.5).normalize(),L=$t(t()-.5,t(),t()-.5);L.addScaledVector(R,-L.dot(R)).normalize();let D=.55+t()*.3;n.add(b,L,R,D,D,2+(t()<.5?0:1),b.clone().sub(g).normalize().add($t(0,.3,0)).normalize(),[t(),.5+.5*t(),t()])}}let p=new le(e.geo(!0),Sd()),w=new le(n.geo(),bd(!0));p.userData.depth=Gr,w.userData.depth=xd,p.renderOrder=0,w.renderOrder=2;let _=new ze;return _.add(p,w),_.userData.cards=n.I.length/6,_}function Lv(i,t,e){let n=In(e),s=new _d,r=new yd,a=[],o=i==3,c=(n()-.5)*.08,l=$t(c,o?.95:.62,0);if(s.tube([$t(0,-.05,0),$t(c*.2,.1,0),$t(c*.5,.3,.01),l],[.04,.027,.021,.006].map(u=>u*(o?.6:1)),t?8:4,-100),o)for(let u=0;u<9;u++){let d=u/8;a.push([$t(c*d,.12+d*.8,0),.125*Math.sin(Math.PI*(.18+.74*d))+.018,1.4])}else{for(let u=0;u<11;u++){let d=u*2.4+n(),f=u/10,g=[.31,.27,.33][i]*Math.sqrt(1-Math.pow(f*1.6-.62,2)*.85),x=.36+f*.47+(n()-.5)*.05,m=$t(Math.cos(d)*g*(.72+.3*n())+c,x,Math.sin(d)*g*(.72+.3*n()));a.push([m,.095+.085*n(),.78]),t&&s.tube([$t(c*.4,.2+f*.22,0),m.clone().lerp($t(c*.5,.4,0),.5).add($t(0,-.03,0)),m],[.014,.009,.003],4,-100)}a.push([$t(c,.56,0),.2,1],[$t(c,.83,0),.14,.85])}let h=$t(c,o?.5:.55,0);for(let[u,d,f]of a){let g=t?o?40:44:o?8:10,x=t?o?.09:.135:o?.17:.235;for(let m=0;m<g;m++){let p=1-(m+.5)/g*1.85,w=m*2.39996+n(),_=Math.sqrt(Math.max(0,1-p*p)),v=$t(Math.cos(w)*_,p,Math.sin(w)*_),y=u.clone().add($t(v.x*d,v.y*d*f,v.z*d).multiplyScalar(.5+.78*n())),E=v.clone().add($t(n()-.5,n()-.5,n()-.5).multiplyScalar(1.1)).normalize(),A=$t(n()-.5,.5+n(),n()-.5);A.addScaledVector(E,-A.dot(E)).normalize();let P=y.clone().sub(h),S=Math.min(1,.3+.75*Math.min(1,P.length()/.36)*(.55+.45*Math.max(0,v.y*.8+.45))),b=x*(.75+.5*n());r.add(y,A,E,b,b,2+(n()<.5?0:1),v.clone().multiplyScalar(.75).add(P.normalize().multiplyScalar(.45)).add($t(0,.12,0)).normalize(),[.25+n()*.45,S,n()],!1,u)}}return[s.geo(!1),r.geo()]}function Dv(i){let t=new ze,e=Sd(),n=bd(!1),s=new Map,r=0;for(let h of md){let u=h[4];!i.hi&&Math.hypot(h[0],h[1])>90&&(u=0);let d=Math.hypot(h[0],h[1])>420?1:0,f=u?0:1+(h[1]<-60?h[0]>0?0:1:2),g=h[3]+"_"+u+"_"+d+"_"+f;(s.get(g)||s.set(g,[]).get(g)).push(h)}let a=new Wt,o=new dn,c=new Oe,l={};for(let[h,u]of s){let[d,f,g]=h.split("_").map(Number),x=d+"_"+f,[m,p]=l[x]||(l[x]=Lv(d,f,40+d*7)),w=new Zn(m,e,u.length),_=new Zn(p,n,u.length);u.forEach((v,y)=>{let E=v[2],A=We(v[0],v[1])-.1,P=d==3?1:1.02+.22*Math.abs(Math.sin(v[0]*3.1));a.compose($t(v[0],A,v[1]),c.setFromEuler(o.set(0,v[0]*5.3+v[1],0)),$t(E*P,E,E*P)),w.setMatrixAt(y,a),_.setMatrixAt(y,a)});for(let v of[w,_])v.computeBoundingSphere(),v.renderOrder=6;w.userData.depth=Gr,_.userData.depth=xd,g&&!i.hi||t.add(w),t.add(_),r+=u.length*(m.index.count+p.index.count)/3}return t.userData.tris=r,t}var bt=(i,t,e)=>new G(i,t,e),wd=`
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
`,Uv=()=>Wn(`in float aS;out vec3 vP,vN,vO;out float vS,vG,vZ;void main(){${wd}vec4 p=M*vec4(position,1.);vP=p.xyz;mat3 m=mat3(M);vZ=length(m[1]);vN=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));vO=p.xyz;vS=aS;vG=hgt(p.xz);gl_Position=projectionMatrix*viewMatrix*p;}`,`in vec3 vP,vN,vO;in float vS,vG,vZ;
vec4 tri(vec3 p,vec3 w){return vec4(texture(uH,p.zy).r,texture(uT,p.zy).r,0,0)*w.x+vec4(texture(uH,p.xz).r,texture(uT,p.xz).r,0,0)*w.y+vec4(texture(uH,p.xy).r,texture(uT,p.xy).r,0,0)*w.z;}
void main(){vec3 N=normalize(vN);float d=distance(vP,cameraPosition);vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;vec3 q=vO*1.05+vS*vec3(3.7,1.3,2.9);vec4 a=tri(q,w),b=tri(q*3.1,w);float h=a.x*.65+b.x*.35;
 vec2 dh=vec2(dFdx(h),dFdy(h));vec3 px=dFdx(vP),py=dFdy(vP);vec3 r1=cross(py,N),r2=cross(N,px);float det=dot(px,r1);N=normalize(abs(det)*N-sign(det)*(dh.x*r1+dh.y*r2)*.055*smoothstep(26.,5.,d));
 float t=a.y*.6+b.y*.4;vec3 c=mix(vec3(.048,.045,.041),vec3(.252,.232,.205),smoothstep(.18,.78,t*.85+h*.35-.08));c*=mix(.82,1.18,fract(vS*7.3));c=mix(c,c*vec3(1.12,1.0,.84),fract(vS*3.1));
 float n=texture(uN,q.xz*.33+q.y*.21).g,n2=texture(uN,q.xy*.8+q.z*.6).g;float oc=smoothstep(.56,.66,n*.6+n2*.4+N.y*.05);c=mix(c,vec3(.30,.205,.045),oc*.55);
 float mo=smoothstep(.50,.74,n2*.55+n*.35+N.y*.24-.07);vec3 mc=mix(vec3(.070,.085,.015),vec3(.24,.215,.035),b.y);float sm=smoothstep(.15,.07,vZ);c=mix(c,mc,mo*.85*(1.-sm));c=mix(c,mix(vec3(.17,.14,.115),vec3(.44,.375,.30),fract(vS*9.7)*.7+t*.3),sm*.9);
 float gd=(vP.y-vG)/clamp(vZ*2.2,.03,1.);float ao=smoothstep(-.12,.42,gd)*.55+.45;c=mix(c*vec3(.66,.68,.55),c,smoothstep(-.02,.22,gd));
 float sh=shadow(vP,normalize(vN),2.)*mix(cloudSh(vP.xz),1.,step(d,30.));vec3 o=lit(c,N,sh,ao*mix(.65,1.,smoothstep(.25,.6,h)));oC=vec4(finish(fogIt(o,vP,cameraPosition)),1.);}`);function Ko(i,t,e){let n=new Tr(1,t),s=n.attributes.position,r=In(i),a=[];for(let u=0;u<9;u++){let d=r()*6.283,f=r()*1.7-.7,g=Math.sqrt(Math.max(0,1-f*f));a.push([Math.cos(d)*g,ni(f,-1,1),Math.sin(d)*g,.7+.22*r()])}let o=new Map,c=[],l=[];for(let u=0;u<s.count;u++){let d=[s.getX(u),s.getY(u),s.getZ(u)].map(g=>Math.round(g*5e3)).join(),f=o.get(d);if(f===void 0){let g=s.getX(u),x=s.getY(u),m=s.getZ(u),p=e,w=Math.pow(Math.pow(Math.abs(g),p)+Math.pow(Math.abs(x),p)+Math.pow(Math.abs(m),p),-1/p);g*=w,x*=w,m*=w;for(let[v,y,E,A]of a){let P=g*v+x*y+m*E-A;P>0&&(g-=v*P*.85,x-=y*P*.85,m-=E*P*.85)}let _=1+((xn(g*1.7+i,x*1.7+m*1.3,1)-.5)*.2+(xn(g*4+m*2.2,x*4+i,2)-.5)*.1+(xn(g*9+x*3,m*9+x*5+i,3)-.5)*.045);f=c.length/3,o.set(d,f),c.push(g*_,x*_,m*_)}l.push(f)}let h=new ue;return h.setAttribute("position",new Ht(c,3)),h.setIndex(l),h.computeVertexNormals(),h}var Gy=new Wt,Fv=new Oe,zv=new dn;function kr(i,t,e,n=3,s=!0){let r=new Zn(i,t,e.length),a=new Float32Array(e.length);e.forEach((c,l)=>{r.setMatrixAt(l,c.m),a[l]=c.s});let o=i.clone();return o.setAttribute("aS",new an(a,1)),r.geometry=o,r.computeBoundingSphere(),r.renderOrder=n,s&&(r.userData.depth=Gr),r}var Vr=(i,t,e,n,s,r,a,o,c)=>new Wt().compose(bt(i,t,e),Fv.setFromEuler(zv.set(n,s,r)),bt(a,o,c));function Ov(i){let t=new ze,e=Uv(),n=i.hi?7:4,s=[0,1,2].map(y=>Ko(11+y*5,i.hi?14:9,2.7)),r=[0,1,2].map(y=>Ko(41+y,1,2.4)),a=[0,1,2].map(y=>Ko(51+y,5,2.6)),o=Array.from({length:8},(y,E)=>Ko(71+E*3,n,4.4+E%3*.8)),c=s.map(()=>[]),l=r.map(()=>[]),h=a.map(()=>[]),u=o.map(()=>[]);for(let[y,E,A,P,S,b,R]of er){let L=A>.11,D=L?R<14?c:h:l,I=R%3;D[I].push({m:Vr(y,We(y,E)+P*(L?.16:.22),E,.08*Math.sin(R),b,.1*Math.cos(R*2.1),A*1.08,P*1.12,S*1.08),s:_s(R,3)})}let d=In(8),f=i.hi?2400:700;for(let y=0;y<f;y++){let E=-8+60*Math.pow(d(),1.5)+(d()<.3?-2:0),A=(d()+d()-1)*1.9,P=ir(E),S=P.x-P.tz*A,b=P.z+P.tx*A;if(Math.abs(Math.abs(A)-.62)<.2&&d()<.7)continue;let R=.012+.052*Math.pow(d(),2.6);l[y%3].push({m:Vr(S,We(S,b)+R*.15,b,d()-.5,d()*6,d()-.5,R,R*.62,R*.8),s:d()})}let g=[],x=0;for(let y=0;y<Pn.length-1;y++){let E=Math.hypot(Pn[y+1][0]-Pn[y][0],Pn[y+1][1]-Pn[y][1]);g.push([x,E]),x+=E}let m=y=>{let E=0;for(;E<g.length-1&&y>g[E][0]+g[E][1];)E++;let A=(y-g[E][0])/g[E][1],P=Pn[E],S=Pn[E+1];return[me(P[0],S[0],A),me(P[1],S[1],A),Math.atan2(-(S[1]-P[1]),S[0]-P[0])]},p=(y,E,A,P,S,b,R)=>{let L=m(ni(y,0,x-.01)),D=L[2]+Math.PI/2,I=L[0]+Math.cos(D)*b,N=L[1]-Math.sin(D)*b;u[R%8].push({m:Vr(I,E,N,(d()-.5)*.14,L[2]+(d()-.5)*.22,(d()-.5)*.1,A*.56,P*.6,S*.56),s:_s(R,9),dist:Math.hypot(I,N)})},w=100,_=y=>.6+.13*Math.sin(y*1.9+.6)+.07*Math.sin(y*4.3)+.2*Ee(.9,.2,y)-.05,v=y=>{let E=m(ni(y,0,x-.01));return We(E[0],E[1])-.1};for(let y=0;y<3;y++)for(let E of[0]){let A=-.1+y*.13,P=[.27,.25,.22][y];for(;A<x;){let S=(y?.3:.38)+d()*[.4,.36,.32][y],b=v(A+S/2)+[0,.25,.47][y],R=_(A)+.06;b-v(A+S/2)<R-.05&&p(A+S/2,b+P/2,S*1.03,P*(1+d()*.16),.46+d()*.1,(d()-.5)*.05,w),w++,A+=S*.97}}{let y=-.05;for(;y<x;){let E=d()<.42,A=E?.58+d()*.36:.36+d()*.3,P=E?.28+d()*.13:.19+d()*.09,S=v(y+A/2)+_(y+A/2);p(y+A/2,S+P*.42,A*1.02,P,.46+d()*.14,(d()-.5)*.06,w++),!E&&d()<.35&&p(y+A/2+.05,S+P*1.18,A*.85,P*.8,.4,0,w++),y+=A*.98}}p(.18,v(.2)+.93,.46,.38,.44,0,903);for(let y=0;y<26;y++){let E=d()*x,A=m(E),P=(d()<.5?-1:1)*(.32+d()*.4),S=A[2]+Math.PI/2,b=A[0]+Math.cos(S)*P,R=A[1]-Math.sin(S)*P,L=.07+d()*.12;l[y%3].push({m:Vr(b,We(b,R)+.02,R,d(),d()*6,d(),L,L*.7,L*.85),s:d()})}return c.forEach((y,E)=>y.length&&t.add(kr(s[E],e,y))),h.forEach((y,E)=>y.length&&t.add(kr(a[E],e,y))),l.forEach((y,E)=>y.length&&t.add(kr(r[E],e,y))),u.forEach((y,E)=>y.length&&t.add(kr(o[E],e,y))),t}function Bv(i){let t=[],e=[],n=[],s=[],r=[],a=In(31),o=(f,g,x,m,p,w,_,v=.012)=>{let y=g.clone().sub(f),E=y.length();y.normalize();let A=Math.abs(y.y)>.9?bt(0,0,1):bt(0,1,0),P=bt().crossVectors(A,y).normalize();A=bt().crossVectors(y,P);let S=10,b=t.length/3;for(let R=0;R<=p;R++){let L=R/p,D=w&&R==p?.8:1,I=(xn(L*3+_,1,4)-.5)*v*3,N=(xn(L*3+_,7,4)-.5)*v*3;for(let O=0;O<=S;O++){let X=O/S*6.28318,B=Math.cos(X),Q=Math.sin(X),j=Math.pow(Math.pow(Math.abs(B),4)+Math.pow(Math.abs(Q),4),-.25)*(1+(xn(L*7+_*3,O%S*1.7,5)-.5)*.22)*D,st=f.clone().addScaledVector(y,E*L).addScaledVector(P,B*j*x/2+I).addScaledVector(A,Q*j*m/2+N);t.push(st.x,st.y,st.z);let pt=P.clone().multiplyScalar(B).addScaledVector(A,Q);e.push(pt.x,pt.y,pt.z),n.push(O/S*.5+_*.37,L*E*.9+_*.61),s.push(_%1)}}for(let R=0;R<p;R++)for(let L=0;L<S;L++){let D=b+R*(S+1)+L;r.push(D,D+1,D+S+1,D+1,D+S+2,D+S+1)}if(w){let R=t.length/3,L=g.clone().addScaledVector(y,.012);t.push(L.x,L.y,L.z),e.push(y.x,y.y,y.z),n.push(_,_),s.push(_%1);let D=b+p*(S+1);for(let I=0;I<S;I++)r.push(D+I,D+I+1,R)}},c=(f,g,x)=>{let m=[];f.forEach(([p,w],_)=>{let v=We(p,w),y=g(_),E=a()*9,A=.165+a()*.05;o(bt(p,v-.3,w),bt(p+(a()-.5)*.05,v+y,w+(a()-.5)*.05),A,A,7,1,E,.008),m.push([p,v,w,y])});for(let p=0;p<m.length-1;p++){let w=m[p],_=m[p+1];for(let v of[.36,.8])x&&x(p,v)||o(bt(w[0],w[1]+w[3]*(v+(a()-.5)*.04),w[2]),bt(_[0],_[1]+_[3]*(v+(a()-.5)*.05),_[2]),.085,.115,6,0,a()*9,.009)}return m},l=c(Nc,f=>f<4?1.1-(f==1?.06:0):f<6?.9:.84);{let f=l[4],g=l[5];o(bt(f[0],f[1]+.12,f[2]),bt(g[0],g[1]+.8,g[2]),.06,.08,5,0,3.3),o(bt(f[0],f[1]+.78,f[2]),bt(g[0],g[1]+.14,g[2]),.06,.08,5,0,5.1)}c(Lc,()=>1.05);let h=(f,g)=>{let x=ir(f),m=x.x-x.tz*g,p=x.z+x.tx*g,w=We(m,p);o(bt(m,w-.3,p),bt(m+.02,w+1.55,p),.13,.13,6,1,2.2),o(bt(m-x.tx*.5,w+1.24,p-x.tz*.5),bt(m+x.tx*.55,w+1.28,p+x.tz*.55),.035,.2,5,1,4.4,.004)};h(-13.6,2.1),h(100,-2.3);let u=new ue;u.setAttribute("position",new Ht(t,3)),u.setAttribute("normal",new Ht(e,3)),u.setAttribute("uv",new Ht(n,2)),u.setAttribute("aK",new Ht(s,1)),u.setIndex(r);let d=new le(u,Wn("in float aK;out vec3 vP,vN;out vec2 vU;out float vK,vG;void main(){vP=position;vN=normal;vU=uv;vK=aK;vG=hgt(position.xz);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",`in vec3 vP,vN;in vec2 vU;in float vK,vG;void main(){vec3 N=normalize(vN);float f=texture(uN,vU.yx*vec2(.10,2.1)).r,f2=texture(uN,vU.yx*vec2(.35,6.)).g,m=texture(uN,vU*.8).g;float h=f*.6+f2*.4;vec2 ux=vU+dFdx(vU),uy=vU+dFdy(vU);vec2 dh=vec2(texture(uN,ux.yx*vec2(.10,2.1)).r*.6+texture(uN,ux.yx*vec2(.35,6.)).g*.4,texture(uN,uy.yx*vec2(.10,2.1)).r*.6+texture(uN,uy.yx*vec2(.35,6.)).g*.4)-h;vec3 px=dFdx(vP),py=dFdy(vP);vec3 r1=cross(py,N),r2=cross(N,px);float det=dot(px,r1);N=normalize(abs(det)*N-sign(det)*(dh.x*r1+dh.y*r2)*.022);
 vec3 c=mix(vec3(.150,.108,.074),vec3(.600,.470,.335),smoothstep(.28,.72,h));c=mix(c,vec3(.36,.33,.28),smoothstep(.5,.75,m)*.45);c*=mix(.8,1.15,vK);float gd=vP.y-vG;c=mix(c,vec3(.10,.115,.03),smoothstep(.42,.0,gd)*smoothstep(.4,.6,m)*.7);
 float sh=shadow(vP,normalize(vN),2.);oC=vec4(finish(fogIt(lit(c,N,sh,mix(.45,1.,smoothstep(-.05,.5,gd))),vP,cameraPosition)),1.);}`,{side:pe}));return d.userData.depth=Gr,d.renderOrder=3,d}var kv=()=>Wn(`in vec4 aC;in vec2 aW;out vec3 vP,vN,vC;out float vT;void main(){${wd}vec4 p=M*vec4(position,1.);float g=textureLod(uN,p.xz*.017-uTime*vec2(.021,-.008),0.).r;p.xz+=vec2(.93,.36)*((g-.3)*.30+.022*sin(uTime*2.1+p.x*2.+p.z*1.3))*aW.x*uWind;vP=p.xyz;vN=normalize(mat3(M)*normal);vC=aC.rgb;vT=aC.a;gl_Position=projectionMatrix*viewMatrix*p;}`,"in vec3 vP,vN,vC;in float vT;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;float sh=shadow(vP,vec3(0,1,0),3.)*cloudSh(vP.xz);float nl=sat(dot(N,uSun)*.5+.5),tr=pow(sat(dot(-V,uSun)*.5+.5),3.)*vT;vec3 o=vC*(SUNC*(nl*.85+tr*.7)*sh+mix(GNDC,SKYC,N.y*.35+.65)*1.05);oC=vec4(finish(fogIt(o,vP,cameraPosition)),1.);}",{side:pe}),Dc=class{constructor(){this.P=[],this.N=[],this.C=[],this.W=[],this.I=[]}poly(i,t,e,n,s=.5){let r=this.P.length/3;for(let a of i)this.P.push(a.x,a.y,a.z),this.N.push(t.x,t.y,t.z),this.C.push(e[0],e[1],e[2],s),this.W.push(n,0);for(let a=1;a<i.length-1;a++)this.I.push(r,r+a,r+a+1)}stem(i,t,e,n,s,r,a){for(let o of[bt(1,0,0),bt(0,0,1)]){let c=this.P.length/3,l=bt(o.z,.2,o.x).normalize();for(let[h,u,d]of[[i,e,r],[t,n,a]])for(let f of[-1,1])this.P.push(h.x+o.x*f*u,h.y,h.z+o.z*f*u),this.N.push(l.x,l.y,l.z),this.C.push(...s,.3),this.W.push(d,0);this.I.push(c,c+1,c+2,c+1,c+3,c+2)}}geo(){let i=new ue;return i.setAttribute("position",new Ht(this.P,3)),i.setAttribute("normal",new Ht(this.N,3)),i.setAttribute("aC",new Ht(this.C,4)),i.setAttribute("aW",new Ht(this.W,2)),i.setIndex(this.I),i}},Hr=[.075,.125,.022];function Vv(i,t,e,n,s){let r=bt(Math.cos(t),0,Math.sin(t)),a=bt(-r.z,0,r.x),o=r.clone().multiplyScalar(e*.5).add(bt(0,e*.5,0)),c=r.clone().multiplyScalar(e).add(bt(0,e*.42,0));i.poly([bt(0,0,0),o.clone().addScaledVector(a,n),c,o.clone().addScaledVector(a,-n)],bt(0,1,0).addScaledVector(r,-.4).normalize(),s,e)}function rd(i,t){let e=new Dc,n=In(t),s=bt(.07,.8,.03),r=bt(.015,.42,0);e.stem(bt(0,0,0),r,.006,.005,Hr,0,.3),e.stem(r,s,.005,.004,Hr,.3,1);let a=i?34:13;for(let o=0;o<a;o++){let c=Math.sqrt((o+.5)/a),l=o*2.39996,h=.155,u=s.clone().add(bt(Math.cos(l)*c*h,.066-c*c*.062+(n()-.5)*.008,Math.sin(l)*c*h));i&&e.stem(s,u,.0016,.0014,[.16,.21,.07],1,1);let d=i?9:3;for(let f=0;f<d;f++){let g=f*2.4+o,x=Math.sqrt(f/d)*.0185*(i?1:1.1),m=u.clone().add(bt(Math.cos(g)*x,.004-x*.18+n()*.004,Math.sin(g)*x)),p=i?.0102:.019,w=(n()-.5)*.9,_=.74+.16*n(),v=[_,_*.985,_*.9],y=bt(Math.cos(g+w),.2*w,Math.sin(g+w)).multiplyScalar(p),E=bt(-Math.sin(g+w),-.2,Math.cos(g+w)).multiplyScalar(p);e.poly([m.clone().add(y),m.clone().add(E),m.clone().sub(y),m.clone().sub(E)],bt(w*.4,1,n()*.4).normalize(),v,1,.4)}}return e.geo()}function ad(i,t){let e=new Dc,n=In(t),s=.82;e.stem(bt(0,0,0),bt(.03,s,.01),.006,.002,Hr,0,1);let r=i?74:26;for(let a=0;a<r;a++){let o=a/(r-1),c=.3+o*.52,l=a*2.39996,h=.034*(1-o*.78),u=(i?.0215:.031)*(1-o*.62),d=bt(.03*c/s+Math.cos(l)*h,c+n()*.008,.01+Math.sin(l)*h),f=bt(Math.cos(l),.25,Math.sin(l)),g=bt(-Math.sin(l),0,Math.cos(l)),x=n(),m=[me(.2,.43,x),me(.06,.165,x),me(.42,.72,x)];e.poly([d.clone().addScaledVector(g,u),d.clone().addScaledVector(f,u*1.3).add(bt(0,u*.5,0)),d.clone().addScaledVector(g,-u),d.clone().add(bt(0,-u*.7,0)).addScaledVector(f,u*.5)],f.clone().normalize(),m,.4+o*.6,.7),i&&e.poly([d.clone().addScaledVector(g,u*.7).add(bt(0,u,0)),d.clone().addScaledVector(f,u*.9).add(bt(0,u*1.3,0)),d.clone().addScaledVector(g,-u*.7).add(bt(0,u,0))],bt(0,1,0),m.map(p=>p*1.25),.4+o*.6,.7)}for(let a=0;a<7;a++)Vv(e,a*2.4,.16+n()*.12,.008,Hr.map(o=>o*(.7+n()*.6)));return e.geo()}function Hv(i){let t=new Dc,e=In(i);for(let n=0;n<3;n++){let s=n*2.1+e(),r=.3+e()*.16,a=bt(Math.cos(s)*.07,r,Math.sin(s)*.07);t.stem(bt(0,0,0),a,.003,.002,Hr,0,.5);let o=(e()-.5)*.7,c=(e()-.5)*.7;for(let l=0;l<5;l++){let h=l*1.2566,u=bt(Math.cos(h),.42+o*Math.cos(h)+c*Math.sin(h),Math.sin(h)),d=bt(-Math.sin(h),0,Math.cos(h)),f=.0205;t.poly([a,a.clone().addScaledVector(u,f*.7).addScaledVector(d,f*.52),a.clone().addScaledVector(u,f),a.clone().addScaledVector(u,f*.7).addScaledVector(d,-f*.52)],bt(-Math.cos(h)*.4,1,-Math.sin(h)*.4).normalize(),[.86,.56+e()*.1,.018],.5,.6)}}return t.geo()}function Gv(i){let t=In(17),e=new ze,n=kv(),s={u1:[],u0:[],s1:[],s0:[],b:[]},r=(l,h,u,d,f=.12)=>{let g=bt(h,0,u);s[l].push({m:Vr(h,We(h,u)-.02,u,(t()-.5)*f,t()*6.28,(t()-.5)*f,d,d,d),s:0})},a=(l,h,u,d,f)=>{let g=ei(h,u,d),x=We(g[0],g[2]),m=ni((g[1]-x)/f,.35,1.7);s[l].push({m:new Wt().compose(bt(g[0]-(l[0]=="u"?.07*m:.03*m),x,g[2]-(l[0]=="u"?.03*m:0)),new Oe,bt(1,1,1).multiplyScalar(m)),s:0})};for(let[l,h,u]of[[48,711,3.4],[95,733,3.1],[108,722,3.5],[186,755,2.9],[262,716,3.2],[255,777,3.5],[92,783,3],[193,840,2.75],[196,682,3.9]])a("u1",l,h,u,.83);for(let[l,h,u]of[[32,566,3.7],[14,610,3.6],[52,596,3.8],[6,580,3.9]])a("s1",l,h,u,.84);for(let[l,h,u]of[[358,778,3],[402,772,3],[388,806,2.9]])a("s1",l,h,u,.84);for(let[l,h,u]of[[1347,684,6],[1373,665,6.1],[1405,682,6],[1310,716,5.9],[1431,704,6.1],[1328,700,6.2],[1390,700,5.8],[1420,690,6.4],[1358,700,6.4]])a("s1",l,h,u,.84);for(let[l,h,u]of[[958,603,12],[972,594,12.4],[982,598,12.8],[966,598,13]])a("s0",l,h,u,.84);for(let l=0;l<12;l++)a("s0",1250+t()*70,569+t()*16,17+t()*3,.84);for(let l=0;l<40;l++){let h=ei(556+t()*105,800+t()*70,4.6+t()*.9);r("b",h[0],h[2],.55+t()*.4)}for(let l=0;l<9;l++){let h=ei(250+t()*130,850+t()*40,3.2+t()*.4);r("b",h[0],h[2],.6+t()*.4)}for(let l=0;l<14;l++){let h=ei(1060+t()*90,660+t()*30,9+t()*2.4);r("u0",h[0],h[2],.55+t()*.25)}let o=i.hi?150:80;for(let l=0;l<o;l++){let h=-14+122*t(),u=ir(h),d=t()<.5?-1:1,f=d*(1.9+t()*t()*11),g=u.x-u.tz*f,x=u.z+u.tx*f,m=t();if(Math.hypot(g,x)<5.5)continue;let p=4+t()*9|0,w=m<.38?"b":m<.7?"u":"s";for(let _=0;_<p;_++){let v=t()*6.28,y=(w=="b"?1.1:.8)*Math.sqrt(t()),E=g+Math.cos(v)*y,A=x+Math.sin(v)*y;if(nr(E,A,5).d<1.7||xv(E,A)<.5||_v(E,A)<.2||Math.hypot(E-Ge.x,A-Ge.z)<1||E<Bt.x0||A<Bt.z0)continue;let P=w=="b"?"b":w+(_%3==0?"1":"0");r(P,E,A,w=="b"?.8+t()*.5:.62+t()*.35,.3)}}let c={u1:rd(1,3),u0:rd(0,4),s1:ad(1,5),s0:ad(0,6),b:Hv(7)};for(let l in s)if(s[l].length){let h=kr(c[l],n,s[l],2,!1);e.add(h)}return e}function Wv(){let i=[],t=[],e=[],n=[],s=(_,v,y,E,A,P)=>{let S=bt().crossVectors(v.clone().sub(_),E.clone().sub(_)).normalize(),b=i.length/3;for(let R of[_,v,y,E])i.push(R.x,R.y,R.z),t.push(S.x,S.y,S.z),e.push(...A,P);n.push(b,b+1,b+2,b,b+2,b+3)},r=(_,v,y,E,A,P,S,b)=>{let R=(L,D,I)=>bt(L,D,I);s(R(_,v,P),R(E,v,P),R(E,A,P),R(_,A,P),S,b),s(R(E,v,y),R(_,v,y),R(_,A,y),R(E,A,y),S,b),s(R(E,v,P),R(E,v,y),R(E,A,y),R(E,A,P),S,b),s(R(_,v,y),R(_,v,P),R(_,A,P),R(_,A,y),S,b),s(R(_,A,P),R(E,A,P),R(E,A,y),R(_,A,y),S,b)},a=[.42,.365,.28],o=[.36,.185,.105],c=[.045,.035,.03],l=[.17,.1,.055],h=(_,v,y,E,A,P)=>{r(_-y/2,-.8,v-E/2,_+y/2,A,v+E/2,a,1);let S=.3,b=_-y/2-S,R=_+y/2+S,L=v+E/2+S,D=v-E/2-S,I=A-.12,N=A+P;s(bt(b,I,L),bt(R,I,L),bt(R,N,v),bt(b,N,v),o,2),s(bt(R,I,D),bt(b,I,D),bt(b,N,v),bt(R,N,v),o,2);for(let O of[b+S,R-S]){let X=O>_?1:-1,B=i.length/3;for(let Q of[bt(O,A,L-S),bt(O,A,D+S),bt(O,N-.05,v)])i.push(Q.x,Q.y,Q.z),t.push(X,0,0),e.push(...a,1);n.push(B,B+1,B+2)}};h(0,0,8.4,5,2.5,1.9),h(-5,.5,3,3.6,1.9,1.3),r(2.6,3,-.5,3.4,5.6,.4,a,1),r(2.5,5.6,-.6,3.5,5.8,.5,[.3,.25,.2],1);let u=2.53;for(let _ of[-2.6,1.9])r(_-.42,1,u-.1,_+.42,1.95,u+.02,c,0),r(_-.55,.9,u-.1,_+.55,1,u+.1,l,0),r(_-.82,.98,u-.05,_-.46,1.97,u+.05,l,0),r(_+.46,.98,u-.05,_+.82,1.97,u+.05,l,0);r(-.55,-.2,u-.1,.45,1.95,u+.03,l,0),r(-4.25,.95,1.1,-4.15,1.6,1.9,c,0),r(-5.4,.8,2.2,-4.7,1.45,2.33,c,0);let d=new ue;d.setAttribute("position",new Ht(i,3)),d.setAttribute("normal",new Ht(t,3)),d.setAttribute("aC",new Ht(e,4)),d.setIndex(n);let f=new le(d,Wn("in vec4 aC;out vec3 vP,vN,vO;out vec4 vC;void main(){vO=position;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;vC=aC;gl_Position=projectionMatrix*viewMatrix*p;}",`in vec3 vP,vN,vO;in vec4 vC;void main(){vec3 N=normalize(vN);vec3 c=vC.rgb;float n=texture(uN,vO.xy*.21+vO.z*.13).g,n2=texture(uT,vO.xy*.22+vO.zz*.2).r;if(vC.a>.5)c*=.62+.5*n+.45*(n2-.4);if(vC.a>1.5){float r=fract(vO.y*3.2);c*=.80+.28*smoothstep(0.,.35,r);c=mix(c,vec3(.24,.21,.09),smoothstep(.56,.68,n)*.4);}
 oC=vec4(finish(fogIt(lit(c,N,shadow(vP,N,1.),1.)*1.08,vP,cameraPosition)),1.);}`,{side:pe})),g=Math.min(We(Gn.x-4,Gn.z+2),We(Gn.x+4,Gn.z+2),We(Gn.x,Gn.z))+.5;f.position.set(Gn.x,g,Gn.z),f.rotation.y=Gn.yaw,f.scale.setScalar(.86),f.userData.depth=Gr,f.renderOrder=6;let x=new ze;x.add(f);let m=new Fi(1,1,1,14);m.translate(0,.5,0);let p=new le(m,Wn("out vec2 vU;out vec3 vP;void main(){vU=uv;vec3 o=(modelMatrix*vec4(0,0,0,1)).xyz;vec3 r=normalize(cross(vec3(0,1,0),cameraPosition-o));float y=uv.y;vec3 p=o+vec3(0,y*9.,0)+r*((uv.x-.5)*(.5+y*3.2)+y*y*3.2+sin(y*7.-uTime*.6)*.25*y);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}","in vec2 vU;in vec3 vP;void main(){float n=texture(uN,vec2(vU.x*.16,vU.y*.42-uTime*.018)).r;float a=smoothstep(.5,.08,abs(vU.x-.5))*smoothstep(0.,.08,vU.y)*pow(max(1.-vU.y,0.),1.3)*sat(n*1.7-.35)*.55;oC=vec4(finish(vec3(.72,.76,.82)),a);}",{transparent:!0,depthWrite:!1,side:pe})),w=bt(3,5.8,0).applyEuler(f.rotation).multiplyScalar(.86).add(f.position);return p.position.copy(w),p.frustumCulled=!1,p.renderOrder=60,x.add(p),x}var Td=[];for(let[i,t]of[[Pn,.36],[Nc,.16],[Lc,.16]])for(let e=0;e<i.length-1;e++)Td.push([...i[e],...i[e+1],t]);var Xv=er.filter(i=>i[2]>.24&&i[3]>.17).map(i=>[i[0],i[1],(i[2]+i[4])/2*.92]).concat([[Ge.x,Ge.z,Ge.r]]);Vo("m",pd);async function Ed({renderer:i,hi:t,step:e,forestShadow:n}){let s=t?{hi:!0,grass:1,sh:4096}:{hi:!1,grass:.62,sh:2048},r=new vi,a=e,o=async _=>{let v=new Image;v.src=window.__ASSETS[_],await v.decode();let y=new Ve(v);return y.wrapS=y.wrapT=pi,y.colorSpace=Vn,y.anisotropy=s.hi?8:4,y.needsUpdate=!0,y};await a("草地の起伏");let c=vv(),l=Qe.w,h=Qe.h,u=new Float32Array(l*h*4);for(let _=0,v=0;_<h;_++)for(let y=0;y<l;y++,v++){let E=Math.max(0,y-1),A=Math.min(l-1,y+1),P=Math.max(0,_-1),S=Math.min(h-1,_+1);u[v*4]=c[v],u[v*4+1]=(c[_*l+A]-c[_*l+E])/((A-E)*Bt.hs),u[v*4+2]=(c[S*l+y]-c[P*l+y])/((S-P)*Bt.hs)}let d=new wn(u,l,h,Be,tn);d.minFilter=d.magFilter=Pe,d.needsUpdate=!0,Te.uHgt.value=d,await a("草むらの場所");let f=new wn(Mv(),Ic.w,Ic.h,Be);if(f.minFilter=f.magFilter=ye,f.needsUpdate=!0,Te.uMask.value=f,await a("空と石の質感"),[Te.uH.value,Te.uT.value,Te.uN.value,Te.uLeaf.value,Te.uCloud.value]=await Promise.all(["h","t","n","leaf","clouds"].map(o)),Te.uLeaf.value.wrapS=Te.uLeaf.value.wrapT=zn,Te.uCloud.value.wrapT=zn,Te.uCloud.value.anisotropy=1,!s.hi||i.capabilities.maxTextureSize<8192){let _=Te.uCloud.value.image,v=document.createElement("canvas");v.width=4096,v.height=728,v.getContext("2d").drawImage(_,0,0,4096,728);let y=new Ve(v);y.wrapS=pi,y.needsUpdate=!0,Te.uCloud.value=y}await a("草地の木"),r.add(Tv(s)),await a(),r.add(Nv(s)),await a(),r.add(Dv(s)),await a("石垣と柵"),r.add(Ov(s)),r.add(Bv(s)),await a("花"),r.add(Gv(s)),r.add(Wv()),r.add(Cv(s));let g=Pv(s);r.add(g.grp);let x=Ev();r.add(x);{let _=Or.last,v=_.attributes.position.array,y=_.attributes.normal.array,E=new Float32Array(v.length),A=new Float32Array(v.length),[P,S]=Je(0,0);for(let D=0;D<v.length;D+=3){let I=ti(v[D],v[D+2]),N=ti(P+y[D],S+y[D+2]);E[D]=I[0],E[D+1]=v[D+1]-Xi,E[D+2]=I[1],A[D]=N[0],A[D+1]=y[D+1],A[D+2]=N[1]}let b=new ue;b.setAttribute("position",new te(E,3)),b.setAttribute("normal",new te(A,3)),b.setIndex(_.index);let R=new Re({glslVersion:An,vertexShader:Br.vertexShader,fragmentShader:Br.fragmentShader,defines:Br.defines,uniforms:{...Br.uniforms,sPatch:{value:1}},transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-6}),L=new le(b,R);L.frustumCulled=!1,L.renderOrder=55,r.add(L)}r.traverse(_=>{_.isMesh&&(_.updateMatrix(),_.matrixAutoUpdate=!1)}),await a("草地の光と影");let m=(_,v,y,E,A,P,S)=>{let b=new Bi(-y,y,y,-y,1,900),R=We(_,v);b.position.set(_,R,v).addScaledVector(gd,420),b.up.set(0,1,0),b.lookAt(_,R,v),b.updateMatrixWorld(),b.updateProjectionMatrix();let L=new Ze(E,E,{depthBuffer:!0,type:En});L.depthTexture=new $n(E,E,pn),L.depthTexture.compareFunction=us,L.depthTexture.minFilter=L.depthTexture.magFilter=ye;let D=[],I=[];r.traverse(N=>{N.isMesh&&(N.userData.depth?(D.push([N,N.material]),N.material=N.userData.depth):N.visible&&(I.push(N),N.visible=!1))}),i.setRenderTarget(L),i.clear(!0,!0,!1),i.render(r,b),D.forEach(([N,O])=>N.material=O),I.forEach(N=>N.visible=!0),S&&S(b),i.setRenderTarget(null),A.value=L.depthTexture,P.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(b.projectionMatrix).multiply(b.matrixWorldInverse)};m(1,-9,21,s.sh,Te.uSh0,Te.uM0),m(18,-66,128,s.sh,Te.uSh1,Te.uM1,n),g.warm(s.hi?46:30);let p=new xi,w=new Wt;return{scene:r,heightAt:We,road:(_,v,y)=>nr(_,v,y),roadPoint:ir,circles:Xv,walls:Td,grass:g,uniforms:Te,trees:md.length,update(_,v,y){Te.uTime.value=v,w.multiplyMatrices(_.projectionMatrix,_.matrixWorldInverse),p.setFromProjectionMatrix(w),g.grp.visible=y,y&&g.update(_.position,p),x.material.uniforms.uInvPV.value.copy(w).invert()}}}var on=i=>document.getElementById(i),or=on("c"),ol=document.documentElement,ri=window.__TEST,Zi=new Set(location.hash.slice(1).split("-")),Bc=matchMedia("(pointer:coarse)").matches,zc=null;try{zc=localStorage.getItem("camp-seam-forest-wakakusa.q")}catch{}var ai=ri?ri.q==="lite":Zi.has("lite")||!Zi.has("high")&&(zc?zc==="lite":Bc),Ad={lite:ai,msaa:ai?2:4};ol.classList.toggle("touch",Bc);var Ss=(i,t,e)=>i+(t-i)*e,$r=(i,t,e)=>Math.max(t,Math.min(e,i)),qr=Hn.camera,Nn=new ke(50,1,.1,16e3),qn=new ke(50,1,.1,16e3);Nn.rotation.order=qn.rotation.order="YXZ";for(let i of[Nn,qn])i.matrixWorldAutoUpdate=!1;var xt={x:0,z:0,y:0,yaw:0,pitch:0,vx:0,vz:0,walk:0,s:-53},Uc={},qv=performance.now(),Ln,De,ii,rr,Xn=9,$i=1,il=0,Nd=[],Ld=[],Yr,ar=i=>{on("say").textContent=i},sr=()=>new Promise(i=>ri?setTimeout(i):requestAnimationFrame(()=>setTimeout(i))),Yv={...Zo,paths:[...Zo.paths,[[2,-48,.9],[2.9,-51,.92],[3.4,-53,.95]],[[5,-48,.9],[4.1,-51,.92],[3.4,-53,.95]],(()=>{let i=[];for(let t=0;t<qi;t+=2){let e=Si(t);i.push([e.x,e.z,Ss(.95,1.25,mn(6,30,t))])}return i})()]},Dd=(i,t)=>{let[e,n]=ti(i,t);return[Ln.ground.height(i,t),ii.heightAt(e,n)+Xi]},ll=(i,t)=>{let e=Rn(i,t);if(e<=0)return Ln.ground.height(i,t);let[n,s]=Dd(i,t);return Ss(n,s,e)},Zr=(i,t)=>mn(qr[i][0],qr[i][1],t);function Zv(){let i=xt.s;Me.sReveal.value=Zr("reveal",i),Me.sVeg.value=$r((i-qr.vegetation[0])/(qr.vegetation[1]-qr.vegetation[0]),0,1),Me.sGrass.value=Zr("grass",i),Me.sFx.value=1-Zr("forestFx",i),Me.sOn.value=Me.sVeg.value>0?1:0}function $v(){xt.s=Ho(xt.x,xt.z),Zv();let i=Me.sFx.value,t=Math.sin(xt.walk*6.4)*.018*Math.min(1,Math.hypot(xt.vx,xt.vz)/1.4)*i,e=Ss(1.6,1.7,Zr("eye",xt.s)),n=sl()/rl(),s=Zr("fov",xt.s),r=n<1?62:n<1.5?54:50,a=47.99,o=n>=1.5?a:Math.min(64,2*Math.atan(Math.tan(a*Math.PI/360)*Math.pow(1.5/n,.42))*180/Math.PI);Nn.fov=qn.fov=Ss(r,o,s),Nn.aspect=qn.aspect=n,Nn.updateProjectionMatrix(),qn.updateProjectionMatrix(),Nn.position.set(xt.x,xt.y+e+t,xt.z),Nn.rotation.set(xt.pitch,xt.yaw,0);let[c,l]=ti(xt.x,xt.z);qn.position.set(c,Nn.position.y-Xi,l),qn.rotation.set(xt.pitch,xt.yaw+js,0);for(let h of[Nn,qn])h.updateMatrix(),h.matrixWorld.copy(h.matrix),h.matrixWorldInverse.copy(h.matrix).invert()}var sl=()=>ri?.w||innerWidth,rl=()=>ri?.h||innerHeight;function Cd(){let i=sl(),t=rl();$i=ri?1:ai?Math.min(devicePixelRatio||1,Bc?1.25:1):Math.min(devicePixelRatio||1,1.75),ri||($i=Math.min($i,Math.sqrt((ai?11e5:3e6)/(i*t)))),Xn=Math.min(Xn,$i),De.size(i,t,Xn)}var Oc=null;function tl(){$v();let i=Me.sOn.value>0&&Oc!=="A";Oc==="A"&&(Me.sOn.value=0),Ln.cull(Nn,"view"),Ln.skyMesh.visible=!i,de.uTime.value=il,i&&ii.update(qn,il,Me.sGrass.value>.001),De.frame(rr,Nn,i?ii.scene:null,qn)}var Ms=new Set,Ti={x:0,y:0},Ki=null,si=null,Rd=0,kc=on("stick"),Vc=on("knob");addEventListener("keydown",i=>{i.ctrlKey||i.metaKey||i.altKey||(Ms.add(i.code),/Arrow|Space/.test(i.code)&&i.preventDefault(),!i.repeat&&(i.code==="KeyR"&&wi("forest"),i.code==="KeyH"&&ol.classList.toggle("clean")))});addEventListener("keyup",i=>Ms.delete(i.code));var cl=()=>{Ms.clear(),Ki=si=null,Ti.x=Ti.y=0,kc.style.opacity=0,Vc.style.transform=""};addEventListener("blur",cl);document.addEventListener("visibilitychange",()=>{cl(),al=performance.now()});addEventListener("orientationchange",cl);or.addEventListener("pointerdown",i=>{i.preventDefault();try{or.setPointerCapture(i.pointerId)}catch{}i.pointerType!=="mouse"&&i.clientX<innerWidth*.45&&!Ki?(Ki={id:i.pointerId,x:i.clientX,y:i.clientY},kc.style.cssText=`left:${i.clientX}px;top:${i.clientY}px;opacity:1`):si||(si={id:i.pointerId,x:i.clientX,y:i.clientY})});or.addEventListener("pointermove",i=>{if(Ki?.id===i.pointerId){let t=(i.clientX-Ki.x)/52,e=(i.clientY-Ki.y)/52,n=Math.hypot(t,e);n>1&&(t/=n,e/=n),Ti.x=t,Ti.y=e,Vc.style.transform=`translate(${t*34}px,${e*34}px)`}else if(si?.id===i.pointerId){let t=i.pointerType==="mouse"?.0028:.0044;xt.yaw-=(i.clientX-si.x)*t,xt.pitch=$r(xt.pitch-(i.clientY-si.y)*t,-1.1,1.25),si.x=i.clientX,si.y=i.clientY}});var Kv=i=>{Ki?.id===i.pointerId&&(Ki=null,Ti.x=Ti.y=0,kc.style.opacity=0,Vc.style.transform=""),si?.id===i.pointerId&&(si=null)};for(let i of["pointerup","pointercancel","lostpointercapture"])or.addEventListener(i,Kv);for(let i of["dblclick","gesturestart","gesturechange","contextmenu","selectstart"])document.addEventListener(i,t=>t.preventDefault(),{passive:!1});document.addEventListener("touchmove",i=>i.cancelable&&i.preventDefault(),{passive:!1});document.addEventListener("touchend",i=>{let t=Date.now();t-Rd<350&&i.cancelable&&!i.target.closest?.("button")&&i.preventDefault(),Rd=t},{passive:!1});function Jv(){let i=null;try{i=[...navigator.getGamepads?.()||[]].find(n=>n&&n.connected&&n.axes.length>=4)}catch{}if(!i)return null;let t=n=>Math.abs(n)<.15?0:(n-Math.sign(n)*.15)/.85,e=n=>i.buttons[n]?.value||0;return{x:t(i.axes[0])+e(15)-e(14),y:t(i.axes[1])+e(13)-e(12),lx:t(i.axes[2]),ly:t(i.axes[3]),run:e(10)||e(7)||e(0),reset:e(9)||e(3)}}var Pd=!1;function el(i,t){let e=Cn(i,t);if(t>-53&&t<=9&&Ln.ground.dist(i,t)<=Hn.walk.forestMargin||e.s>0&&e.s<qi-.5&&e.d<=Ss(Hn.walk.corridorMargin[0],Hn.walk.corridorMargin[1],mn(8,34,e.s)))return!0;let n=ii.road(...ti(i,t),12);return n.hit&&n.s>-18&&n.s<Hn.walk.meadowEnd&&n.d<=Hn.walk.meadowLat}function Qv(i,t){let e=Math.max(1,Math.ceil(Math.hypot(i,t)/.12));for(let n=0;n<e;n++){let s=xt.x+i/e,r=xt.z+t/e;for(let a=0;a<2;a++){for(let o of Nd){let c=s-o[0],l=r-o[1],h=Math.hypot(c,l),u=o[2];h<u&&h>1e-5&&(s=o[0]+c/h*u,r=o[1]+l/h*u)}for(let o of Ld){let c=o[2]-o[0],l=o[3]-o[1],h=$r(((s-o[0])*c+(r-o[1])*l)/(c*c+l*l),0,1),u=s-o[0]-c*h,d=r-o[1]-l*h,f=Math.hypot(u,d),g=o[4];f<g&&f>1e-5&&(s+=u/f*(g-f),r+=d/f*(g-f))}}if(el(s,r))xt.x=s,xt.z=r;else if(el(s,xt.z))xt.x=s,xt.vz*=.5;else if(el(xt.x,r))xt.z=r,xt.vx*=.5;else{xt.vx*=.3,xt.vz*=.3;break}}}function Ud(i){let t=Jv(),e=Ti.x,n=Ti.y,s=Ms.has("ShiftLeft")||Ms.has("ShiftRight"),r=u=>Ms.has(u)?1:0;e+=Math.max(r("KeyD"),r("ArrowRight"))-Math.max(r("KeyA"),r("ArrowLeft")),n+=Math.max(r("KeyS"),r("ArrowDown"))-Math.max(r("KeyW"),r("ArrowUp")),xt.yaw+=(r("KeyQ")-r("KeyE"))*i*1.5,t&&(e+=t.x,n+=t.y,xt.yaw-=t.lx*Math.abs(t.lx)*i*2.4,xt.pitch-=t.ly*Math.abs(t.ly)*i*1.7,s||=t.run>.4,t.reset&&!Pd&&wi("forest"),Pd=!!t.reset),xt.pitch=$r(xt.pitch,-1.1,1.25);let a=Math.hypot(e,n);a>1&&(e/=a,n/=a);let o=s?3.6:1.8,c=Math.cos(xt.yaw),l=Math.sin(xt.yaw),h=1-Math.exp(-i*7.5);xt.vx+=((e*c+n*l)*o-xt.vx)*h,xt.vz+=((-e*l+n*c)*o-xt.vz)*h,Qv(xt.vx*i,xt.vz*i),xt.y+=(ll(xt.x,xt.z)-xt.y)*(1-Math.exp(-i*11)),xt.walk+=Math.hypot(xt.vx,xt.vz)*i*.62}function nl(i,t,e,n){xt.x=i,xt.z=t,xt.yaw=e,xt.pitch=n,xt.vx=xt.vz=0,xt.y=ll(i,t),xt.s=Ho(i,t)}var Fd=(i,t)=>Math.atan2(-(t[0]-i[0]),-(t[1]-i[1]));function wi(i){if(i==="forest")nl(0,0,0,-.85*Math.PI/180);else if(i==="meadow"){let[t,e]=Je(0,0);nl(t,e,-js,-5.67*Math.PI/180)}else{let t=Si(.5),e=Si(6);nl(t.x,t.z,Fd([t.x,t.z],[e.x,e.z]),-.03)}}function jv(){let i=[],t=s=>new _i(Zo.paths[s].map(r=>new G(r[0],0,r[1])),!1,"centripetal").getPoints(60);for(let s of t(0))s.z<0&&i.push([s.x,s.z]);for(let s of t(2).slice(1))i.push([s.x,s.z]);for(let s=0;s<qi;s+=.8){let r=Si(s);i.push([r.x,r.z])}for(let s=1;s<=40;s++){let r=ii.roadPoint(s);i.push(Je(r.x,r.z))}let e=[0];for(let s=1;s<i.length;s++)e.push(e[s-1]+Math.hypot(i[s][0]-i[s-1][0],i[s][1]-i[s-1][1]));let n=e.at(-1);return{len:n,at(s){s=$r(s,0,n-.001);let r=0;for(;e[r+1]<=s;)r++;let a=(s-e[r])/(e[r+1]-e[r]);return[Ss(i[r][0],i[r+1][0],a),Ss(i[r][1],i[r+1][1],a)]}}}var en=null,zd=i=>i<-10?"森":i<38?"接続路":"草地",Id=i=>{i=Float32Array.from(i).sort();let t=e=>+i[Math.min(i.length-1,Math.floor(i.length*e))].toFixed(1);return{枚数:i.length,中央値:t(.5),p95:t(.95),p99:t(.99),最大:t(1)}};function tx(i){en.d+=Math.min(i,100)/1e3*3.2;let t=Yr.len,e=en.d>t,n=e?2*t-en.d:en.d,s=Yr.at(n),r=Yr.at(n+(e?-4:4));if(en.f++>5&&(en.z[zd(xt.s)]||=[]).push(i),en.d>=2*t){let c=Object.fromEntries(Object.entries(en.z).map(([l,h])=>[l,Id(h)]));c.全体=Id(Object.values(en.z).flat()),c.解像度=De.dims.join("×"),c.画質=ai?"軽量":"高",en=null,window.__bench=c,on("out").hidden=!1,on("out").textContent=`往復 ${(2*t).toFixed(0)}m の計測（ms／枚）　${c.画質} ${c.解像度}
`+Object.entries(c).filter(l=>l[1].枚数).map(([l,h])=>`${l}：中央値 ${h.中央値}　95% ${h.p95}　99% ${h.p99}　最大 ${h.最大}（${h.枚数}枚）`).join(`
`),wi("corridor");return}let o=Fd(s,r)-xt.yaw;o=Math.atan2(Math.sin(o),Math.cos(o)),xt.x=s[0],xt.z=s[1],xt.yaw+=o*Math.min(1,i/350),xt.pitch=-.05,xt.y=ll(xt.x,xt.z)}var al=0,jo=0,Fc=0,Wr=0,Xr=0;function Od(i){requestAnimationFrame(Od);let t=i-al;if(al=i,document.hidden||t<=0)return;let e=Math.min(.05,t/1e3);if(il+=e,en?tx(t):Ud(e),tl(),jo+=t,Fc++,jo>900){let n=Fc*1e3/jo;on("meter").textContent=`${n.toFixed(0)} fps　${De.dims.join("×")}　${zd(xt.s)}　三角形 ${(De.r.info.render.triangles/1e6).toFixed(1)}M　描画 ${De.r.info.render.calls}`,jo=Fc=0,en||(n<43?(Wr++,Xr=0):n>56?(Xr++,Wr=0):Wr=Xr=0,Wr>=2&&Xn>$i*.5?(Xn=Math.max($i*.5,Xn*.85),Wr=0,De.size(sl(),rl(),Xn)):Xr>=6&&Xn<$i*.98&&(Xn=Math.min($i,Xn*1.08),Xr=-14,De.size(sl(),rl(),Xn)))}}async function ex(){let i=e=>{Uc[e]=Math.round(performance.now()-qv)};Me.sO.value=new Yt(...Je(0,0)),Me.sD.value=new Yt(Math.sin(js),-Math.cos(js)),Me.sBR.value=new re(...Wi);{let e=Hn.patch.rect,n=.8;Me.sPR.value=new re(e[0]+n,e[1]+n,e[2]-n,e[3]-n)}{let e=new Uint8Array(vs.length);for(let s=0;s<e.length;s++)e[s]=Math.round(vs[s]*255);let n=new wn(e,zr[0],zr[1],Ys);n.minFilter=n.magFilter=ye,n.unpackAlignment=1,n.needsUpdate=!0,Me.sB.value=n}De=$u(or,Ad),De.r.debug.checkShaderErrors=!!ri,ar("森をひろげています"),await sr();let t=await Yu(ai,Math.min(ai?2:8,De.r.capabilities.getMaxAnisotropy()));if(de.tLeafC.value=t.leafC,de.tLeafN.value=t.leafN,de.tGC.value=t.gndC,de.tGN.value=t.gndN,de.tBC.value=t.barkC,de.tBN.value=t.barkN,i("森の素材"),ar("森を組んでいます"),await sr(),Ln=Zu(t,Yv,Ad),i("森の組み立て"),rr=new vi,rr.add(Ln.root),ar("森に光を通しています"),await sr(),De.shadows(rr,Ln),i("森の影"),ii=await Ed({renderer:De.r,hi:!ai,step:async e=>{e&&ar(e+"をととのえています"),await sr()},forestShadow(e){let n=e.clone(),s=new Wt().makeRotationY(-js),r=Je(0,0);s.setPosition(r[0],Xi,r[1]),n.matrixWorldAutoUpdate=!1,n.matrixWorld.copy(s).multiply(e.matrixWorld),n.matrixWorldInverse.copy(n.matrixWorld).invert();let a=[];Ln.cull(n,"shadow"),rr.traverse(o=>{o.isMesh&&(a.push([o,o.material,o.visible]),o.userData.d?o.material=o.userData.d:o.visible=!1)}),De.r.render(rr,n),a.forEach(([o,c,l])=>{o.material=c,o.visible=l})}}),i("草地の準備"),Nd=[...Ln.solids.map(e=>[e[0],e[1],e[2]+.28]),...ii.circles.map(e=>[...Je(e[0],e[1]),e[2]+.34])].filter(e=>Cn(e[0],e[1]).d>1.3||e[2]<.6),Ld=ii.walls.map(e=>[...Je(e[0],e[1]),...Je(e[2],e[3]),e[4]+.34]),Yr=jv(),Cd(),wi(Zi.has("meadow")?"meadow":Zi.has("corridor")?"corridor":"forest"),!ri){ar("まもなく歩けます"),await sr();for(let e of["meadow","corridor","forest"])wi(e),tl(),await sr();wi(Zi.has("meadow")?"meadow":Zi.has("corridor")?"corridor":"forest")}tl(),i("最初の1枚"),addEventListener("resize",Cd),on("load").classList.add("done"),setTimeout(()=>on("load").remove(),900),ri||requestAnimationFrame(e=>{al=e,requestAnimationFrame(Od)}),window.seam={P:xt,F:Ln,M:ii,X:De,U:de,SU:Me,cam:Nn,camM:qn,go:wi,set:nl,step:Ud,draw:tl,along:Cn,at:Si,B:Rn,LEN:qi,heights:Dd,ground:ll,route:Yr,times:Uc,key:Ms,ax:Ti,toLocal:ti,toWorld:Je,progress:Ho,allowed:el,force:e=>{Oc=e},benchFrom:e=>{en={d:e,f:0,z:{}}},setTime:e=>{il=e},info:()=>({draws:De.r.info.render.calls,tris:De.r.info.render.triangles,geometries:De.r.info.memory.geometries,textures:De.r.info.memory.textures,reveal:Me.sReveal.value,forest:Ln.info,meadowTrees:ii.trees,times:Uc})}}on("q").textContent=ai?"画質：軽量":"画質：高";on("q").onclick=()=>{try{localStorage.setItem("camp-seam-forest-wakakusa.q",ai?"high":"lite")}catch{}(Zi.has("lite")||Zi.has("high"))&&(location.hash=""),location.reload()};for(let i of document.querySelectorAll("[data-go]"))i.onclick=()=>{en=null,wi(i.dataset.go),or.focus({preventScroll:!0})};on("m").onclick=()=>ol.classList.toggle("metered");on("b").onclick=()=>{on("out").hidden=!0,ol.classList.add("metered"),cl(),en={d:0,f:0,z:{}},wi("forest")};ex().catch(i=>{console.error(i),ar("表示できませんでした："+(i?.message||i)),window.seamError=String(i?.stack||i)});export{wi as go,Dd as heights};
