cmake_minimum_required(VERSION 3.22.1)
project(r8_witness_jni LANGUAGES CXX)

add_library(witness_jni SHARED witness.cpp)
