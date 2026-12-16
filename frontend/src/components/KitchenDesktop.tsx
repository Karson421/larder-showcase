import React from 'react';
import {View, Text, Platform, useWindowDimensions, TouchableOpacity, StyleSheet} from 'react-native';
import {useTranslation} from 'react-i18next';

export function useDesktop(){
  const {width} = useWindowDimensions();
  return Platform.OS === 'web' && width >= 900;
}

export function useCopy(){
  const {i18n} = useTranslation();
  return (en:string,zh:string) => i18n.language.startsWith('zh') ? zh : en;
}

export function Action({label,onPress,selected=false}: {label:string,onPress:()=>void,selected?:boolean}){
  return <TouchableOpacity accessibilityRole="button" onPress={onPress}
    style={[desk.action,selected && {backgroundColor:'#204938'}]}>
    <Text style={{fontWeight:'600',color:selected?'#fffdf5':'#204938'}}>{label}</Text>
  </TouchableOpacity>
}

export const desk=StyleSheet.create({
  page:{flex:1,backgroundColor:'#faf9f4',paddingHorizontal:44,paddingVertical:32},
  inner:{width:'100%',maxWidth:1200,alignSelf:'center',gap:24,flex:1},
  title:{fontFamily:'Georgia, serif',fontSize:42,color:'#183e30'},
  row:{flexDirection:'row',alignItems:'center',gap:12},
  action:{paddingHorizontal:20,minHeight:44,justifyContent:'center',alignItems:'center',backgroundColor:'#e9ede3',borderRadius:24},
  panel:{backgroundColor:'#fff',borderRadius:20,padding:24,gap:16},
  text:{fontSize:16,lineHeight:24,color:'#486352'},
});
