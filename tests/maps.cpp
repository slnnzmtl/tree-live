// Sources/maps.hpp without the app: which frame is drawn on which map.
#include <cstdio>
#include "maps.hpp"
int fails=0;
void is(bool ok,const char*what){if(!ok){fails++;printf("not so: %s\n",what);}}
int main(){
 Maps<char> m;char on=0;auto put=[&](char c){on=c;};
 is(!m.take(0,put)&&!m.take(5,put),"without a map nothing is drawn");
 m.add(5,'a');is(!m.take(4,put)&&on==0,"a frame of another map is not drawn");
 is(m.take(5,put)&&on=='a',"the map goes over with its first frame");
 m.add(6,'b');is(m.take(5,put)&&on=='a',"until then the frames of the one before go on");
 m.add(7,'c');is(m.take(7,put)&&on=='c'&&m.waiting.empty(),"the latest wins, and older ones are let go");
 is(!m.take(6,put)&&on=='c',"and never come back");m.add(6,'b');is(m.waiting.empty(),"also when they are late");
 for(int i=8;i<100;i++)m.add(i,'x');is(m.waiting.size()==3,"few are kept");is(m.take(99,put)&&on=='x',"and the latest of them is there");
 m.clear();m.add(3,'z');is(m.take(3,put)&&on=='z',"a new start counts from anywhere");
 return fails;
}
