// The maps that are unpacked and wait for the first frame that was made for them. No frame is drawn on the map of another one, and none waits: the latest frame is drawn, or the picture before it stays.
#pragma once
#include <map>
#include <utility>
template<class T> struct Maps{
 std::map<int,T> waiting;int now=0;
 void add(int no,T map){if(no<=now)return;waiting[no]=std::move(map);while(waiting.size()>3)waiting.erase(waiting.begin());}
 // True when a frame of this map may be drawn. put gets the map when it is a new one; it and all before it are then no longer kept.
 template<class F> bool take(int no,F put){
  if(no==now)return now>0;auto it=waiting.find(no);if(it==waiting.end())return false;
  put(it->second);now=no;waiting.erase(waiting.begin(),std::next(it));return true;
 }
 void clear(){waiting.clear();now=0;}
};
