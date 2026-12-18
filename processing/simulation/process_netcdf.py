from dataclasses import dataclass
from itertools import islice
from typing import Literal
import re
import xarray as xr
import json
from pathlib import Path
import argparse
import pandas as pd
import numpy as np
import math

human_height = 1.4000000953674316
STAGGERED_SCENARIOS = ("S1_3_", "S6_1_", "S6_2_")
PLANE_HOURS = range(24)  # Exclude the final 23:59:58 sample.

def get_building_height(scenario: str) -> float:
    return 30.0 if scenario.startswith(("S1_1_", "S6_6_")) else 16.0


@dataclass(frozen=True)
class VariableCategory:
    name: str
    variables: dict[str, str]


def get_building_variables(prefix: str, surface: str) -> dict[str, str]:
    return {
        f"{prefix}_WallTempNode1Outside": f"{surface.capitalize()} surface temperature",
        f"{prefix}_WallSystemLWIncoming": f"Incoming LW radiation, {surface}",
        f"{prefix}_WallSystemLWEmitted": f"Outgoing LW radiation, {surface}",
        f"{prefix}_WallSystemLWEnergyBalance": f"Net LW radiation, {surface}",
        f"{prefix}_WallSystemSWReceived": f"Received SW radiation, {surface}",
        f"{prefix}_WallSystemSWDirAbsorbed": f"Absorbed SW radiation, {surface}",
        f"{prefix}_WallSystemSWReflected": f"Reflected SW radiation, {surface}",
        f"{prefix}_WallSystemSHTransCoeffOutside":
            f"Convective heat transfer coefficient, {surface}",
    }


sw_radiation_variables = {
    "QSWDir": "Direct SW radiation",
    "QSWDiff": "Diffuse SW radiation",
    "QSWRefl": "Reflected SW radiation",
}

ground_sw_radiation_variables = {
    "QSWDirHor": "Direct SW radiation, ground",
    "QSWDiffHor": "Diffuse SW radiation, ground",
    "QSWReflRecHor": "Reflected SW radiation received, ground",
}


variable_categories = {
    "atmospheric": VariableCategory(
        name="Atmosphere",
        variables={
            "T": "Air temperature",
            "RelHum": "Relative humidity",
            "SpecHum": "Specific humidity",
            "WindSpd": "Wind speed",
            "TMRT": "Mean radiant temperature",
        },
    ),
    "comfort": VariableCategory(
        name="Thermal comfort",
        variables={
            "UTCI": "UTCI",
            "PET": "PET",
        },
    ),
    "sw_radiation": VariableCategory(
        name="SW radiation",
        variables={
            **sw_radiation_variables,
            **ground_sw_radiation_variables,
        },
    ),
    "lw_radiation": VariableCategory(
        name="LW radiation",
        variables={
            "QLWSumAllFluxes": "Incoming LW radiation",
            "QLWEmit": "Outgoing LW radiation",
            "QLWBudget": "Net LW radiation",
        },
    ),
    "ground_surface": VariableCategory(
        name="Ground surface",
        variables={
            "TSurf": "Ground surface temperature",
            "QSurf": "Specific humidity at the surface",
            "UVSurf": "Wind speed above the surface",
        },
    ),
    "heat_fluxes": VariableCategory(
        name="Surface heat fluxes",
        variables={
            "SensHeatFlux": "Sensible heat flux",
            "LatentHeatFlux": "Latent heat flux",
            "SoilHeatFlux": "Ground heat flux",
        },
    ),
    "facade": VariableCategory(
        name="Building façade (façade average)",
        variables=get_building_variables("$Fac", "façade"),
    ),
    "roof": VariableCategory(
        name="Roof surface (roof average)",
        variables=get_building_variables("ZFac", "roof"),
    ),
    "soil": VariableCategory(
        name="Soil",
        variables={
            "SoilTemp": "Soil temperature",
        },
    ),
}

atmosphere_variables = list(variable_categories["atmospheric"].variables)
underground_level_variables = list(variable_categories["soil"].variables)

ground_level_variables = [
    *atmosphere_variables,
    *sw_radiation_variables,
    *variable_categories["comfort"].variables,
]

surface_level_variables = [
    *variable_categories["ground_surface"].variables,
    *variable_categories["heat_fluxes"].variables,
    *ground_sw_radiation_variables,
    *variable_categories["lw_radiation"].variables,
]

facade_variables = list(variable_categories["facade"].variables)
roof_variables = list(variable_categories["roof"].variables)
building_data_variables = facade_variables + roof_variables

x_coords_name = "GridsJ" # "GridsI"
y_coords_name = "GridsI" # "GridsJ"

def process_netcdf(scenario_name: str, input_directory: str, output_directory: str):
    print(f"========= Processing scenario: {scenario_name} =========")

    input_path = Path(input_directory) / f"{scenario_name}.nc"
    print(f"Processing NetCDF at : {input_path}")

    ds = xr.open_dataset(input_path)
    print(ds)

    print("Processing building heights, soil types, and objects...")
    export_buildings_and_soil_maps_and_objects(scenario_name, ds, output_directory)
    print("Done processing building heights, soil types, and objects.", end="\n\n")

    var_keys = [
        variable
        for category in variable_categories.values()
        for variable in category.variables
    ]

    print("Exporting variable attributes...")
    export_variable_attributes(ds, output_directory)
    print("Done exporting variable attributes.", end="\n\n")

    print("Processing simulation results slices...")
    save_plane_slices_for_multiple_vars_at_multiple_times(
        scenario_name, ds, output_directory, variable_names=var_keys
    )
    print("Done processing simulation results slices.", end="\n\n")

    points = get_time_series_points(scenario_name)

    depth_points = [
        point for point in points
        if point.depth_variables
    ]

    shallow_depth_points = [
        point for point in depth_points
        if point.coords[2] > -0.5
    ]

    print("Exporting time series points list...")

    save_json_for_scenario(
        [point.to_json() for point in points],
        output_directory,
        scenario_name,
        "",
        "timeSeriesPoints",
    )

    print("Exporting time series points...")

    export_time_series_points(
        scenario_name,
        ds,
        points,
        output_directory,
    )

    print("Exporting depth series points...")

    export_depth_series_for_time_series_points(
        scenario_name,
        ds,
        depth_points,
        output_directory,
    )

    print("Exporting depth temporal variations points...")

    export_depth_temporal_variations_for_time_series_points(
        scenario_name,
        ds,
        shallow_depth_points,
        output_directory,
    )

    print("Done !", end="\n\n\n\n")


# Building heights and soil types helpers

def export_buildings_and_soil_maps_and_objects(scenario_name: str, ds, output_directory: str = "processed_data"):
    building_heights = ds.data_vars["BuildingHeight"]
    bh_dict = building_height_dict(building_heights)
    bh_dict["defaultSideColor"] = hardcoded_side_color(scenario_name)
    bh_dict["defaultTopColor"] = hardcoded_top_color(scenario_name)

    soil_profile_type = ds.data_vars["SoilProfileType"]
    st_dict = soiltype_dict(soil_profile_type)
    if scenario_name.startswith("S3_3") or scenario_name.startswith("S6_1") or scenario_name.startswith("S6_4") or scenario_name.startswith("S6_6"): # shitty hack for grass
        st_dict["defaultSoilType"] = 3000
    
    objects = ds.data_vars["Objects"]
    obj_dict = objects_dict_scenarios(scenario_name, objects)

    # Save the processed data
    save_json_for_scenario(bh_dict, output_directory, scenario_name, "", "buildingMap", pretty=False)
    save_json_for_scenario(st_dict, output_directory, scenario_name, "", "soilMap", pretty=False)
    save_json_for_scenario(obj_dict, output_directory, scenario_name, "", "objectsMap", pretty=False)

def hardcoded_side_color(scenario_name: str):
    if scenario_name.startswith("S2_1") or scenario_name.startswith("S6_2") or scenario_name.startswith("S6_3"):
        return "#eeeeee"
    elif scenario_name.startswith("S2_2"):
        return "#8ad7dc"
    elif scenario_name.startswith("S2_3") or scenario_name.startswith("S6_1") or scenario_name.startswith("S6_5") or scenario_name.startswith("S6_6"):
        return "#00e000"
    return "#aaaaaa"

def hardcoded_top_color(scenario_name: str):
    return "#aaaaaa"

def building_height_dict(building_heights):
    first_time_slice = building_heights.isel(Time=0)
    dataframe = first_time_slice.to_dataframe().reset_index().drop(columns=["Time"]).rename(columns={x_coords_name: "x", y_coords_name: "y", "BuildingHeight": "h"})
    dataframe_cleaned = dataframe[dataframe["h"].notna()]

    for col in ["x", "y", "h"]:
        dataframe_cleaned[col] = dataframe_cleaned[col].apply(lambda v: int(v) if float(v).is_integer() else v)

    most_common_building_height = dataframe_cleaned["h"].mode()[0]
    
    # Convert to list of dicts and remove 'h' if equal to most_common_building_height, reduces size of JSON by about 29%
    records = []
    for record in dataframe_cleaned.to_dict(orient="records"):
        if record["h"] == most_common_building_height:
            record = {k: v for k, v in record.items() if k != "h"}
        records.append(record)
    
    return {
        "defaultHeight": float(most_common_building_height),
        "buildingsParts": records
    }

def soiltype_dict(soil_profile_type):
    first_time_slice = soil_profile_type.isel(Time=0)
    dataframe = first_time_slice.to_dataframe().reset_index().drop(columns=["Time"]).rename(columns={x_coords_name: "x", y_coords_name: "y", "SoilProfileType": "t"})
    for col in ["x", "y", "t"]:
        dataframe[col] = dataframe[col].apply(lambda v: int(v) if float(v).is_integer() else v)

    most_common_soil_type = dataframe["t"].mode()[0]
    dataframe_anomalies = dataframe[dataframe["t"] != most_common_soil_type]

    anomalies_dict = {}
    for _, row in dataframe_anomalies.iterrows():
        key = f"{row['x']};{row['y']}"
        anomalies_dict[key] = int(row["t"])

    return {
        "defaultSoilType": int(most_common_soil_type),
        "anomalies": anomalies_dict
    }

def objects_dict_scenarios(scenario_name: str, objects):
    if scenario_name.startswith("S4_2") or scenario_name.startswith("S6_4"): # betula trees
        return objects_dict_trees(-2)
    elif scenario_name.startswith("S6_1"): # betula trees staggered
        return objects_dict_trees_staggered(-2)
    elif scenario_name.startswith("S4_3") or scenario_name.startswith("S6_3"): # acer trees
        return objects_dict_trees(-3)
    elif scenario_name.startswith("S6_5"): # acer trees
        return objects_dict_trees_wide(-3)
    elif scenario_name.startswith("S5_1"): # mist nozzles
        return objects_dict_water_bodies(-10)
    elif scenario_name.startswith("S6_2"): # mist nozzles
        return objects_dict_water_bodies(-10, stagger=True)
    elif scenario_name.startswith("S5_2") or scenario_name.startswith("S6_4"): # fountains
        return objects_dict_water_bodies(-11)

    return objects_dict(objects)

def objects_dict(objects):
    first_time_slice = objects.isel(Time=0).sel(GridsK=0.2) # Only objects on the ground (on the 2m*2m square centered at height 1m so, so touching the ground)
    dataframe = first_time_slice.to_dataframe().reset_index().drop(columns=["Time","GridsK"]).rename(columns={x_coords_name: "x", y_coords_name: "y", "Objects": "o"})
    print(dataframe)
    dataframe_cleaned = dataframe[dataframe["o"].notna() & (dataframe["o"] > 1)] # 0 is no object and 1 is building, already taken into account in building heights
    print(dataframe_cleaned)

    if dataframe_cleaned.empty:
        return {
            "defaultObject": 0,
            "objects": []
        }

    for col in ["x", "y", "o"]:
        dataframe_cleaned[col] = dataframe_cleaned[col].apply(lambda v: int(v) if float(v).is_integer() else v)

    print(dataframe_cleaned)
    most_common_object = dataframe_cleaned["o"].mode()[0]


    # Convert to list of dicts and remove 'o' if equal to most_common_object, reduces size of JSON by about 29%
    records = []
    for record in dataframe_cleaned.to_dict(orient="records"):
        if record["o"] == most_common_object:
            record = {k: v for k, v in record.items() if k != "o"}
        records.append(record)

    return {
        "defaultObject": int(most_common_object),
        "objects": records
    }

def objects_dict_trees(type: int = -2):
    return {
        "defaultObject": type,
        "objects": [ # hardcoded list provided by Jaafar, values seem to be the index of the 2x2 square, so multiplied by 2 here
            { "x": 31 * 2, "y": 28 * 2 },
            { "x": 31 * 2, "y": 24 * 2 },
            { "x": 31 * 2, "y": 20 * 2 },
            { "x": 34 * 2, "y": 26 * 2 },
            { "x": 34 * 2, "y": 22 * 2 },
            { "x": 31 * 2, "y": 37 * 2 },
            { "x": 31 * 2, "y": 41 * 2 },
            { "x": 31 * 2, "y": 45 * 2 },
            { "x": 34 * 2, "y": 43 * 2 },
            { "x": 34 * 2, "y": 39 * 2 },
            { "x": 31 * 2, "y": 55 * 2 },
            { "x": 31 * 2, "y": 59 * 2 },
            { "x": 31 * 2, "y": 63 * 2 },
            { "x": 34 * 2, "y": 61 * 2 },
            { "x": 34 * 2, "y": 57 * 2 },
            { "x": 31 * 2, "y": 73 * 2 },
            { "x": 31 * 2, "y": 77 * 2 },
            { "x": 31 * 2, "y": 81 * 2 },
            { "x": 34 * 2, "y": 79 * 2 },
            { "x": 34 * 2, "y": 75 * 2 },
            { "x": 49 * 2, "y": 73 * 2 },
            { "x": 49 * 2, "y": 77 * 2 },
            { "x": 49 * 2, "y": 81 * 2 },
            { "x": 52 * 2, "y": 79 * 2 },
            { "x": 52 * 2, "y": 75 * 2 },
            { "x": 49 * 2, "y": 63 * 2 },
            { "x": 49 * 2, "y": 59 * 2 },
            { "x": 52 * 2, "y": 61 * 2 },
            { "x": 49 * 2, "y": 55 * 2 },
            { "x": 52 * 2, "y": 57 * 2 },
            { "x": 49 * 2, "y": 45 * 2 },
            { "x": 49 * 2, "y": 41 * 2 },
            { "x": 49 * 2, "y": 37 * 2 },
            { "x": 52 * 2, "y": 39 * 2 },
            { "x": 52 * 2, "y": 44 * 2 },
            { "x": 49 * 2, "y": 19 * 2 },
            { "x": 49 * 2, "y": 23 * 2 },
            { "x": 49 * 2, "y": 27 * 2 },
            { "x": 52 * 2, "y": 25 * 2 },
            { "x": 52 * 2, "y": 21 * 2 },
            { "x": 67 * 2, "y": 27 * 2 },
            { "x": 67 * 2, "y": 23 * 2 },
            { "x": 67 * 2, "y": 19 * 2 },
            { "x": 70 * 2, "y": 21 * 2 },
            { "x": 70 * 2, "y": 25 * 2 },
            { "x": 67 * 2, "y": 37 * 2 },
            { "x": 67 * 2, "y": 41 * 2 },
            { "x": 67 * 2, "y": 45 * 2 },
            { "x": 70 * 2, "y": 43 * 2 },
            { "x": 70 * 2, "y": 39 * 2 },
            { "x": 67 * 2, "y": 55 * 2 },
            { "x": 67 * 2, "y": 59 * 2 },
            { "x": 67 * 2, "y": 63 * 2 },
            { "x": 70 * 2, "y": 61 * 2 },
            { "x": 70 * 2, "y": 57 * 2 },
            { "x": 67 * 2, "y": 73 * 2 },
            { "x": 67 * 2, "y": 77 * 2 },
            { "x": 67 * 2, "y": 81 * 2 },
            { "x": 70 * 2, "y": 79 * 2 },
            { "x": 70 * 2, "y": 75 * 2 }
        ]
    }

def objects_dict_trees_staggered(type: int = -2):
    return {
        "defaultObject": type,
        "objects": [ # hardcoded list provided by Jaafar, values seem to be the index of the 2x2 square, so multiplied by 2 here
            { "x": (30 - 0.5) * 2, "y": 63 * 2 },
            { "x": (30 - 0.5) * 2, "y": 60 * 2 },
            { "x": (30 - 0.5) * 2, "y": 57 * 2 },
            { "x": (35 - 0.5) * 2, "y": 62 * 2 },
            { "x": (35 - 0.5) * 2, "y": 58 * 2 },
            { "x": (48 - 0.5) * 2, "y": 63 * 2 },
            { "x": (48 - 0.5) * 2, "y": 60 * 2 },
            { "x": (48 - 0.5) * 2, "y": 57 * 2 },
            { "x": (53 - 0.5) * 2, "y": 62 * 2 },
            { "x": (53 - 0.5) * 2, "y": 58 * 2 },
            { "x": (66 - 0.5) * 2, "y": 63 * 2 },
            { "x": (66 - 0.5) * 2, "y": 60 * 2 },
            { "x": (66 - 0.5) * 2, "y": 57 * 2 },
            { "x": (71 - 0.5) * 2, "y": 62 * 2 },
            { "x": (71 - 0.5) * 2, "y": 58 * 2 },
            { "x": (39 - 0.5) * 2, "y": 81 * 2 },
            { "x": (39 - 0.5) * 2, "y": 78 * 2 },
            { "x": (39 - 0.5) * 2, "y": 75 * 2 },
            { "x": (44 - 0.5) * 2, "y": 80 * 2 },
            { "x": (44 - 0.5) * 2, "y": 76 * 2 },
            { "x": (57 - 0.5) * 2, "y": 81 * 2 },
            { "x": (57 - 0.5) * 2, "y": 78 * 2 },
            { "x": (57 - 0.5) * 2, "y": 75 * 2 },
            { "x": (62 - 0.5) * 2, "y": 80 * 2 },
            { "x": (62 - 0.5) * 2, "y": 76 * 2 },
            { "x": (75 - 0.5) * 2, "y": 81 * 2 },
            { "x": (75 - 0.5) * 2, "y": 78 * 2 },
            { "x": (75 - 0.5) * 2, "y": 75 * 2 },
            { "x": (80 - 0.5) * 2, "y": 80 * 2 },
            { "x": (80 - 0.5) * 2, "y": 76 * 2 },
            { "x": (39 - 0.5) * 2, "y": 45 * 2 },
            { "x": (39 - 0.5) * 2, "y": 42 * 2 },
            { "x": (39 - 0.5) * 2, "y": 39 * 2 },
            { "x": (44 - 0.5) * 2, "y": 44 * 2 },
            { "x": (44 - 0.5) * 2, "y": 40 * 2 },
            { "x": (57 - 0.5) * 2, "y": 45 * 2 },
            { "x": (57 - 0.5) * 2, "y": 42 * 2 },
            { "x": (57 - 0.5) * 2, "y": 39 * 2 },
            { "x": (62 - 0.5) * 2, "y": 44 * 2 },
            { "x": (62 - 0.5) * 2, "y": 40 * 2 },
            { "x": (75 - 0.5) * 2, "y": 45 * 2 },
            { "x": (75 - 0.5) * 2, "y": 42 * 2 },
            { "x": (75 - 0.5) * 2, "y": 39 * 2 },
            { "x": (80 - 0.5) * 2, "y": 44 * 2 },
            { "x": (80 - 0.5) * 2, "y": 40 * 2 },
            { "x": (30 - 0.5) * 2, "y": 27 * 2 },
            { "x": (30 - 0.5) * 2, "y": 24 * 2 },
            { "x": (30 - 0.5) * 2, "y": 21 * 2 },
            { "x": (35 - 0.5) * 2, "y": 26 * 2 },
            { "x": (35 - 0.5) * 2, "y": 22 * 2 },
            { "x": (48 - 0.5) * 2, "y": 27 * 2 },
            { "x": (48 - 0.5) * 2, "y": 24 * 2 },
            { "x": (48 - 0.5) * 2, "y": 21 * 2 },
            { "x": (53 - 0.5) * 2, "y": 26 * 2 },
            { "x": (53 - 0.5) * 2, "y": 22 * 2 },
            { "x": (66 - 0.5) * 2, "y": 27 * 2 },
            { "x": (66 - 0.5) * 2, "y": 24 * 2 },
            { "x": (66 - 0.5) * 2, "y": 21 * 2 },
            { "x": (71 - 0.5) * 2, "y": 26 * 2 },
            { "x": (71 - 0.5) * 2, "y": 22 * 2 }
        ]
    }

def objects_dict_trees_wide(type: int = -2):
    return {
        "defaultObject": type,
        "objects": [ # hardcoded list provided by Jaafar, values seem to be the index of the 2x2 square, so multiplied by 2 here
            { "x": 23 * 2, "y": 91 * 2 },
            { "x": 23 * 2, "y": 87 * 2 },
            { "x": 23 * 2, "y": 83 * 2 },
            { "x": 27 * 2, "y": 89 * 2 },
            { "x": 27 * 2, "y": 85 * 2 },
            { "x": 23 * 2, "y": 66 * 2 },
            { "x": 23 * 2, "y": 62 * 2 },
            { "x": 23 * 2, "y": 58 * 2 },
            { "x": 27 * 2, "y": 64 * 2 },
            { "x": 27 * 2, "y": 60 * 2 },
            { "x": 23 * 2, "y": 41 * 2 },
            { "x": 23 * 2, "y": 37 * 2 },
            { "x": 23 * 2, "y": 33 * 2 },
            { "x": 27 * 2, "y": 39 * 2 },
            { "x": 27 * 2, "y": 35 * 2 },
            { "x": 23 * 2, "y": 16 * 2 },
            { "x": 23 * 2, "y": 12 * 2 },
            { "x": 23 * 2, "y": 8  * 2},
            { "x": 27 * 2, "y": 14 * 2 },
            { "x": 27 * 2, "y": 10 * 2 },
            { "x": 48 * 2, "y": 16 * 2 },
            { "x": 48 * 2, "y": 12 * 2 },
            { "x": 48 * 2, "y": 8  * 2},
            { "x": 52 * 2, "y": 14 * 2 },
            { "x": 52 * 2, "y": 10 * 2 },
            { "x": 48 * 2, "y": 33 * 2 },
            { "x": 48 * 2, "y": 37 * 2 },
            { "x": 48 * 2, "y": 41 * 2 },
            { "x": 52 * 2, "y": 35 * 2 },
            { "x": 52 * 2, "y": 39 * 2 },
            { "x": 48 * 2, "y": 58 * 2 },
            { "x": 48 * 2, "y": 62 * 2 },
            { "x": 48 * 2, "y": 66 * 2 },
            { "x": 52 * 2, "y": 60 * 2 },
            { "x": 52 * 2, "y": 64 * 2 },
            { "x": 48 * 2, "y": 83 * 2 },
            { "x": 48 * 2, "y": 87 * 2 },
            { "x": 48 * 2, "y": 91 * 2 },
            { "x": 52 * 2, "y": 85 * 2 },
            { "x": 52 * 2, "y": 89 * 2 },
            { "x": 73 * 2, "y": 91 * 2 },
            { "x": 73 * 2, "y": 87 * 2 },
            { "x": 73 * 2, "y": 83 * 2 },
            { "x": 77 * 2, "y": 89 * 2 },
            { "x": 77 * 2, "y": 85 * 2 },
            { "x": 73 * 2, "y": 66 * 2 },
            { "x": 73 * 2, "y": 62 * 2 },
            { "x": 73 * 2, "y": 58 * 2 },
            { "x": 77 * 2, "y": 64 * 2 },
            { "x": 77 * 2, "y": 60 * 2 },
            { "x": 73 * 2, "y": 41 * 2 },
            { "x": 73 * 2, "y": 37 * 2 },
            { "x": 73 * 2, "y": 33 * 2 },
            { "x": 77 * 2, "y": 39 * 2 },
            { "x": 77 * 2, "y": 35 * 2 },
            { "x": 73 * 2, "y": 16 * 2 },
            { "x": 73 * 2, "y": 12 * 2 },
            { "x": 73 * 2, "y": 8  * 2},
            { "x": 77 * 2, "y": 14 * 2 },
            { "x": 77 * 2, "y": 10 * 2 }
        ]
    }

def objects_dict_water_bodies(type: int = -10, stagger: bool = False):
    offset = 9 if stagger else 0
    return {
        "defaultObject": type,
        "objects": [
            { "x": 30 * 2, "y": 18 * 2 },
            { "x": 33 * 2, "y": 18 * 2 },
            { "x": 48 * 2, "y": 18 * 2 },
            { "x": 51 * 2, "y": 18 * 2 },
            { "x": 66 * 2, "y": 18 * 2 },
            { "x": 69 * 2, "y": 18 * 2 },
            { "x": 30 * 2, "y": 19 * 2 },
            { "x": 33 * 2, "y": 19 * 2 },
            { "x": 48 * 2, "y": 19 * 2 },
            { "x": 51 * 2, "y": 19 * 2 },
            { "x": 66 * 2, "y": 19 * 2 },
            { "x": 69 * 2, "y": 19 * 2 },
            { "x": 30 * 2, "y": 20 * 2 },
            { "x": 33 * 2, "y": 20 * 2 },
            { "x": 48 * 2, "y": 20 * 2 },
            { "x": 51 * 2, "y": 20 * 2 },
            { "x": 66 * 2, "y": 20 * 2 },
            { "x": 69 * 2, "y": 20 * 2 },
            { "x": 30 * 2, "y": 21 * 2 },
            { "x": 33 * 2, "y": 21 * 2 },
            { "x": 48 * 2, "y": 21 * 2 },
            { "x": 51 * 2, "y": 21 * 2 },
            { "x": 66 * 2, "y": 21 * 2 },
            { "x": 69 * 2, "y": 21 * 2 },
            { "x": 30 * 2, "y": 22 * 2 },
            { "x": 33 * 2, "y": 22 * 2 },
            { "x": 48 * 2, "y": 22 * 2 },
            { "x": 51 * 2, "y": 22 * 2 },
            { "x": 66 * 2, "y": 22 * 2 },
            { "x": 69 * 2, "y": 22 * 2 },
            { "x": 30 * 2, "y": 23 * 2 },
            { "x": 33 * 2, "y": 23 * 2 },
            { "x": 48 * 2, "y": 23 * 2 },
            { "x": 51 * 2, "y": 23 * 2 },
            { "x": 66 * 2, "y": 23 * 2 },
            { "x": 69 * 2, "y": 23 * 2 },
            { "x": 30 * 2, "y": 24 * 2 },
            { "x": 33 * 2, "y": 24 * 2 },
            { "x": 48 * 2, "y": 24 * 2 },
            { "x": 51 * 2, "y": 24 * 2 },
            { "x": 66 * 2, "y": 24 * 2 },
            { "x": 69 * 2, "y": 24 * 2 },
            { "x": 30 * 2, "y": 25 * 2 },
            { "x": 33 * 2, "y": 25 * 2 },
            { "x": 48 * 2, "y": 25 * 2 },
            { "x": 51 * 2, "y": 25 * 2 },
            { "x": 66 * 2, "y": 25 * 2 },
            { "x": 69 * 2, "y": 25 * 2 },
            { "x": 30 * 2, "y": 26 * 2 },
            { "x": 33 * 2, "y": 26 * 2 },
            { "x": 48 * 2, "y": 26 * 2 },
            { "x": 51 * 2, "y": 26 * 2 },
            { "x": 66 * 2, "y": 26 * 2 },
            { "x": 69 * 2, "y": 26 * 2 },
            { "x": 30 * 2, "y": 27 * 2 },
            { "x": 33 * 2, "y": 27 * 2 },
            { "x": 48 * 2, "y": 27 * 2 },
            { "x": 51 * 2, "y": 27 * 2 },
            { "x": 66 * 2, "y": 27 * 2 },
            { "x": 69 * 2, "y": 27 * 2 },
            { "x": (30 + offset) * 2, "y": 36 * 2 },
            { "x": (33 + offset) * 2, "y": 36 * 2 },
            { "x": (48 + offset) * 2, "y": 36 * 2 },
            { "x": (51 + offset) * 2, "y": 36 * 2 },
            { "x": (66 + offset) * 2, "y": 36 * 2 },
            { "x": (69 + offset) * 2, "y": 36 * 2 },
            { "x": (30 + offset) * 2, "y": 37 * 2 },
            { "x": (33 + offset) * 2, "y": 37 * 2 },
            { "x": (48 + offset) * 2, "y": 37 * 2 },
            { "x": (51 + offset) * 2, "y": 37 * 2 },
            { "x": (66 + offset) * 2, "y": 37 * 2 },
            { "x": (69 + offset) * 2, "y": 37 * 2 },
            { "x": (30 + offset) * 2, "y": 38 * 2 },
            { "x": (33 + offset) * 2, "y": 38 * 2 },
            { "x": (48 + offset) * 2, "y": 38 * 2 },
            { "x": (51 + offset) * 2, "y": 38 * 2 },
            { "x": (66 + offset) * 2, "y": 38 * 2 },
            { "x": (69 + offset) * 2, "y": 38 * 2 },
            { "x": (30 + offset) * 2, "y": 39 * 2 },
            { "x": (33 + offset) * 2, "y": 39 * 2 },
            { "x": (48 + offset) * 2, "y": 39 * 2 },
            { "x": (51 + offset) * 2, "y": 39 * 2 },
            { "x": (66 + offset) * 2, "y": 39 * 2 },
            { "x": (69 + offset) * 2, "y": 39 * 2 },
            { "x": (30 + offset) * 2, "y": 40 * 2 },
            { "x": (33 + offset) * 2, "y": 40 * 2 },
            { "x": (48 + offset) * 2, "y": 40 * 2 },
            { "x": (51 + offset) * 2, "y": 40 * 2 },
            { "x": (66 + offset) * 2, "y": 40 * 2 },
            { "x": (69 + offset) * 2, "y": 40 * 2 },
            { "x": (30 + offset) * 2, "y": 41 * 2 },
            { "x": (33 + offset) * 2, "y": 41 * 2 },
            { "x": (48 + offset) * 2, "y": 41 * 2 },
            { "x": (51 + offset) * 2, "y": 41 * 2 },
            { "x": (66 + offset) * 2, "y": 41 * 2 },
            { "x": (69 + offset) * 2, "y": 41 * 2 },
            { "x": (30 + offset) * 2, "y": 42 * 2 },
            { "x": (33 + offset) * 2, "y": 42 * 2 },
            { "x": (48 + offset) * 2, "y": 42 * 2 },
            { "x": (51 + offset) * 2, "y": 42 * 2 },
            { "x": (66 + offset) * 2, "y": 42 * 2 },
            { "x": (69 + offset) * 2, "y": 42 * 2 },
            { "x": (30 + offset) * 2, "y": 43 * 2 },
            { "x": (33 + offset) * 2, "y": 43 * 2 },
            { "x": (48 + offset) * 2, "y": 43 * 2 },
            { "x": (51 + offset) * 2, "y": 43 * 2 },
            { "x": (66 + offset) * 2, "y": 43 * 2 },
            { "x": (69 + offset) * 2, "y": 43 * 2 },
            { "x": (30 + offset) * 2, "y": 44 * 2 },
            { "x": (33 + offset) * 2, "y": 44 * 2 },
            { "x": (48 + offset) * 2, "y": 44 * 2 },
            { "x": (51 + offset) * 2, "y": 44 * 2 },
            { "x": (66 + offset) * 2, "y": 44 * 2 },
            { "x": (69 + offset) * 2, "y": 44 * 2 },
            { "x": (30 + offset) * 2, "y": 45 * 2 },
            { "x": (33 + offset) * 2, "y": 45 * 2 },
            { "x": (48 + offset) * 2, "y": 45 * 2 },
            { "x": (51 + offset) * 2, "y": 45 * 2 },
            { "x": (66 + offset) * 2, "y": 45 * 2 },
            { "x": (69 + offset) * 2, "y": 45 * 2 },
            { "x": 30 * 2, "y": 54 * 2 },
            { "x": 33 * 2, "y": 54 * 2 },
            { "x": 48 * 2, "y": 54 * 2 },
            { "x": 51 * 2, "y": 54 * 2 },
            { "x": 66 * 2, "y": 54 * 2 },
            { "x": 69 * 2, "y": 54 * 2 },
            { "x": 30 * 2, "y": 55 * 2 },
            { "x": 33 * 2, "y": 55 * 2 },
            { "x": 48 * 2, "y": 55 * 2 },
            { "x": 51 * 2, "y": 55 * 2 },
            { "x": 66 * 2, "y": 55 * 2 },
            { "x": 69 * 2, "y": 55 * 2 },
            { "x": 30 * 2, "y": 56 * 2 },
            { "x": 33 * 2, "y": 56 * 2 },
            { "x": 48 * 2, "y": 56 * 2 },
            { "x": 51 * 2, "y": 56 * 2 },
            { "x": 66 * 2, "y": 56 * 2 },
            { "x": 69 * 2, "y": 56 * 2 },
            { "x": 30 * 2, "y": 57 * 2 },
            { "x": 33 * 2, "y": 57 * 2 },
            { "x": 48 * 2, "y": 57 * 2 },
            { "x": 51 * 2, "y": 57 * 2 },
            { "x": 66 * 2, "y": 57 * 2 },
            { "x": 69 * 2, "y": 57 * 2 },
            { "x": 30 * 2, "y": 58 * 2 },
            { "x": 33 * 2, "y": 58 * 2 },
            { "x": 48 * 2, "y": 58 * 2 },
            { "x": 51 * 2, "y": 58 * 2 },
            { "x": 66 * 2, "y": 58 * 2 },
            { "x": 69 * 2, "y": 58 * 2 },
            { "x": 30 * 2, "y": 59 * 2 },
            { "x": 33 * 2, "y": 59 * 2 },
            { "x": 48 * 2, "y": 59 * 2 },
            { "x": 51 * 2, "y": 59 * 2 },
            { "x": 66 * 2, "y": 59 * 2 },
            { "x": 69 * 2, "y": 59 * 2 },
            { "x": 30 * 2, "y": 60 * 2 },
            { "x": 33 * 2, "y": 60 * 2 },
            { "x": 48 * 2, "y": 60 * 2 },
            { "x": 51 * 2, "y": 60 * 2 },
            { "x": 66 * 2, "y": 60 * 2 },
            { "x": 69 * 2, "y": 60 * 2 },
            { "x": 30 * 2, "y": 61 * 2 },
            { "x": 33 * 2, "y": 61 * 2 },
            { "x": 48 * 2, "y": 61 * 2 },
            { "x": 51 * 2, "y": 61 * 2 },
            { "x": 66 * 2, "y": 61 * 2 },
            { "x": 69 * 2, "y": 61 * 2 },
            { "x": 30 * 2, "y": 62 * 2 },
            { "x": 33 * 2, "y": 62 * 2 },
            { "x": 48 * 2, "y": 62 * 2 },
            { "x": 51 * 2, "y": 62 * 2 },
            { "x": 66 * 2, "y": 62 * 2 },
            { "x": 69 * 2, "y": 62 * 2 },
            { "x": 30 * 2, "y": 63 * 2 },
            { "x": 33 * 2, "y": 63 * 2 },
            { "x": 48 * 2, "y": 63 * 2 },
            { "x": 51 * 2, "y": 63 * 2 },
            { "x": 66 * 2, "y": 63 * 2 },
            { "x": 69 * 2, "y": 63 * 2 },
            { "x": (30 + offset) * 2, "y": 72 * 2 },
            { "x": (33 + offset) * 2, "y": 72 * 2 },
            { "x": (48 + offset) * 2, "y": 72 * 2 },
            { "x": (51 + offset) * 2, "y": 72 * 2 },
            { "x": (66 + offset) * 2, "y": 72 * 2 },
            { "x": (69 + offset) * 2, "y": 72 * 2 },
            { "x": (30 + offset) * 2, "y": 73 * 2 },
            { "x": (33 + offset) * 2, "y": 73 * 2 },
            { "x": (48 + offset) * 2, "y": 73 * 2 },
            { "x": (51 + offset) * 2, "y": 73 * 2 },
            { "x": (66 + offset) * 2, "y": 73 * 2 },
            { "x": (69 + offset) * 2, "y": 73 * 2 },
            { "x": (30 + offset) * 2, "y": 74 * 2 },
            { "x": (33 + offset) * 2, "y": 74 * 2 },
            { "x": (48 + offset) * 2, "y": 74 * 2 },
            { "x": (51 + offset) * 2, "y": 74 * 2 },
            { "x": (66 + offset) * 2, "y": 74 * 2 },
            { "x": (69 + offset) * 2, "y": 74 * 2 },
            { "x": (30 + offset) * 2, "y": 75 * 2 },
            { "x": (33 + offset) * 2, "y": 75 * 2 },
            { "x": (48 + offset) * 2, "y": 75 * 2 },
            { "x": (51 + offset) * 2, "y": 75 * 2 },
            { "x": (66 + offset) * 2, "y": 75 * 2 },
            { "x": (69 + offset) * 2, "y": 75 * 2 },
            { "x": (30 + offset) * 2, "y": 76 * 2 },
            { "x": (33 + offset) * 2, "y": 76 * 2 },
            { "x": (48 + offset) * 2, "y": 76 * 2 },
            { "x": (51 + offset) * 2, "y": 76 * 2 },
            { "x": (66 + offset) * 2, "y": 76 * 2 },
            { "x": (69 + offset) * 2, "y": 76 * 2 },
            { "x": (30 + offset) * 2, "y": 77 * 2 },
            { "x": (33 + offset) * 2, "y": 77 * 2 },
            { "x": (48 + offset) * 2, "y": 77 * 2 },
            { "x": (51 + offset) * 2, "y": 77 * 2 },
            { "x": (66 + offset) * 2, "y": 77 * 2 },
            { "x": (69 + offset) * 2, "y": 77 * 2 },
            { "x": (30 + offset) * 2, "y": 78 * 2 },
            { "x": (33 + offset) * 2, "y": 78 * 2 },
            { "x": (48 + offset) * 2, "y": 78 * 2 },
            { "x": (51 + offset) * 2, "y": 78 * 2 },
            { "x": (66 + offset) * 2, "y": 78 * 2 },
            { "x": (69 + offset) * 2, "y": 78 * 2 },
            { "x": (30 + offset) * 2, "y": 79 * 2 },
            { "x": (33 + offset) * 2, "y": 79 * 2 },
            { "x": (48 + offset) * 2, "y": 79 * 2 },
            { "x": (51 + offset) * 2, "y": 79 * 2 },
            { "x": (66 + offset) * 2, "y": 79 * 2 },
            { "x": (69 + offset) * 2, "y": 79 * 2 },
            { "x": (30 + offset) * 2, "y": 80 * 2 },
            { "x": (33 + offset) * 2, "y": 80 * 2 },
            { "x": (48 + offset) * 2, "y": 80 * 2 },
            { "x": (51 + offset) * 2, "y": 80 * 2 },
            { "x": (66 + offset) * 2, "y": 80 * 2 },
            { "x": (69 + offset) * 2, "y": 80 * 2 },
            { "x": (30 + offset) * 2, "y": 81 * 2 },
            { "x": (33 + offset) * 2, "y": 81 * 2 },
            { "x": (48 + offset) * 2, "y": 81 * 2 },
            { "x": (51 + offset) * 2, "y": 81 * 2 },
            { "x": (66 + offset) * 2, "y": 81 * 2 },
            { "x": (69 + offset) * 2, "y": 81 * 2 }
        ]
    }
# Export variable schemas in a json file for consumption by frontend

def export_variable_attributes(ds: xr.Dataset, output_directory: str):
    categories = {}
    variables = {}

    for category_slug, category in variable_categories.items():
        categories[category_slug] = {
            "name": category.name,
            "variables": list(category.variables),
        }

        for variable_name, long_name in category.variables.items():
            variables[variable_name] = get_variable_attributes_in_dict(
                ds,
                variable_name,
                category_slug,
                long_name,
            )

    save_json(
        to_json_compatible({"categories": categories, "variables": variables}),
        f"{output_directory}/variablesAttributes.json",
    )


def get_variable_attributes_in_dict(
    ds: xr.Dataset,
    variable_name: str,
    category_slug: str,
    long_name: str,
) -> dict:
    source_variable_name = variable_name.replace("$", "X")
    attrs = ds.data_vars[source_variable_name].attrs.copy()

    attrs["category_slug"] = category_slug
    attrs["long_name"] = long_name
    attrs["units"] = prettify_unit(attrs["units"])

    if variable_name in ("UTCI", "PET"):
        attrs["available_at"] = [human_height]

    elif variable_name in surface_level_variables:
        attrs["available_at"] = [0.2]
        attrs["group"] = "surface_level"

    elif variable_name in building_data_variables:
        attrs["available_at"] = [human_height, 16.0, 17.0, 30.0, 31.0]
        attrs["group"] = "building_data"

    elif variable_name in underground_level_variables:
        attrs["available_at"] = [-0.25, -1.25]
        attrs["group"] = "underground_level"

    elif variable_name in atmosphere_variables:
        attrs["available_at"] = [0.2, human_height, 8.0, 15.0, 17.0, 31.0]

    else:
        attrs["available_at"] = [0.2, human_height, 17.0, 31.0]

    if variable_name == "T":
        attrs["valid_min"] = 10
        attrs["valid_max"] = 50
    elif variable_name == "RelHum":
        attrs["valid_min"] = 20
        attrs["valid_max"] = 80
    elif variable_name == "WindSpd":
        attrs["valid_min"] = 0
        attrs["valid_max"] = 20

    return attrs

# Save plane slices for multiple variables at multiple times

def save_plane_slices_for_multiple_vars_at_multiple_times(
    scenario: str,
    ds,
    output_directory: str,
    variable_names=["T", "RH", "WS", "WD"],
    time_indices=PLANE_HOURS,
):
    for variable_name in variable_names:
        if variable_name in surface_level_variables or variable_name in building_data_variables:
            continue
        
        for time_index in time_indices:
            print(f"Processing slices for variable '{variable_name}' at time index {time_index}...")
            save_plane_slices_for_var_at_time(
                scenario, ds, output_directory, variable_slug=variable_name, time_index=time_index
            )

def save_plane_slices_for_var_at_time(scenario: str, ds, output_directory: str, variable_slug="T", time_index=0):
    variable_at_time = get_variable_at_time(ds, variable_slug, time_index)
    slicers = get_underground_plane_slicers_for_scenario(scenario) if variable_slug in underground_level_variables else get_plane_slicers_for_scenario(scenario)

    for slicer in slicers:
        sliced = slicer["slicer"](variable_at_time)
        array_2d = slice_to_array_of_arrays(df=sliced, index_column=slicer.get("index_column", "x"), columns=slicer.get("columns", "y"), value_column="value")
        dict = {
            "data": to_json_compatible(array_2d),
        }
        save_slice_to_json(scenario, output_directory, variable_slug, time_index=time_index, slicer_slug=slicer["slug"], dict=dict)


def get_variable_at_time(ds, variable_name, time_index=0):
    variable = ds.data_vars[variable_name]
    time_slice = variable.isel(Time=time_index)
    df = time_slice.to_dataframe().reset_index().drop(columns=["Time"]).rename(columns={x_coords_name: "x", y_coords_name: "y", "GridsK": "z", "SoilLevels": "z", variable_name: "value"})
    return df

def slice_xy_plane_at_z(df, z_value):
    return df[df["z"] == z_value]

def slice_yz_plane_at_x(df, x_value):
    return df[df["x"] == x_value]

def get_plane_slicers_for_scenario(scenario: str):
    canopy_height = get_building_height(scenario) + 1.0

    mid_building_x_per_scenario = {
        "S1_2_Wide_Canyon": 73.0,
    }

    return [
        {
            "slug": "horizontal_ground",
            "slicer": lambda df: slice_xy_plane_at_z(df, 0.2),
        },
        {
            "slug": "horizontal_human_height",
            "slicer": lambda df: slice_xy_plane_at_z(df, human_height),
        },
        {
            "slug": "horizontal_building_canopy",
            "slicer": lambda df: slice_xy_plane_at_z(df, canopy_height),
        },
        {
            "slug": "vertical_mid_canyon",
            "slicer": lambda df: slice_yz_plane_at_x(df, 99.0),
            "index_column": "y",
            "columns": "z",
        },
        {
            "slug": "vertical_mid_building",
            "slicer": lambda df: slice_yz_plane_at_x(df, mid_building_x_per_scenario.get(scenario, 79.0)),
            "index_column": "y",
            "columns": "z",
        },
    ]

def get_underground_plane_slicers_for_scenario(scenario: str):
    mid_building_x_per_scenario = {
        "S1_2_Wide_Canyon": 73.0,
    }

    return [
        {
            "slug": "horizontal_underground",
            "slicer": lambda df: slice_xy_plane_at_z(df, 0.250),
        },
        {
            "slug": "horizontal_underground_deep",
            "slicer": lambda df: slice_xy_plane_at_z(df, 1.250),
        },
        {
            "slug": "vertical_mid_canyon_underground",
            "slicer": lambda df: slice_yz_plane_at_x(df, 99.0),
            "index_column": "y",
            "columns": "z",
        },
        {
            "slug": "vertical_mid_canyon_underground_deep",
            "slicer": lambda df: slice_yz_plane_at_x(df, mid_building_x_per_scenario.get(scenario, 79.0)),
            "index_column": "y",
            "columns": "z",
        },
    ]

# Time series points

Coordinates = tuple[float, float, float]
Orientation = Literal["X", "Y", "Z"]


@dataclass(frozen=True)
class SourceZone:
    """Opposite cell centers of a rectangular surface, inclusive, in metres."""

    start: Coordinates
    end: Coordinates


@dataclass(frozen=True)
class TimeSeriesPoint:
    name: str
    slug: str
    coords: Coordinates
    variables: tuple[str, ...]
    plane: str | None = None
    depth_variables: tuple[str, ...] = ()
    orientation: Orientation | None = None
    source_zone: SourceZone | None = None

    def netcdf_variable(self, variable: str) -> str:
        if self.orientation is None:
            return variable

        return variable.replace("$", self.orientation)

    def to_json(self) -> dict:
        return {
            "n": self.name,
            "s": self.slug,
            "c": self.coords,
            "v": self.variables,
            "d": self.depth_variables,
            "p": self.plane,
        }


def get_canyon_side_points(
    side: Literal["windward", "leeward"],
    xy: tuple[float, float],
    mid_height: float,
) -> list[TimeSeriesPoint]:
    name = f"Urban canyon, {side}"
    slug = f"urban_canyon_{side}"

    return [
        TimeSeriesPoint(
            name=f"{name} (-1.25 m)",
            slug=f"{slug}_underground_deep",
            coords=(*xy, -1.25),
            variables=tuple(underground_level_variables),
            depth_variables=("SoilTemp",),
            plane="horizontal_underground_deep",
        ),
        TimeSeriesPoint(
            name=f"{name} (-0.25 m)",
            slug=f"{slug}_underground",
            coords=(*xy, -0.25),
            variables=tuple(underground_level_variables),
            depth_variables=("SoilTemp",),
            plane="horizontal_underground",
        ),
        TimeSeriesPoint(
            name=f"{name} (0.2 m)",
            slug=f"{slug}_ground",
            coords=(*xy, 0.2),
            variables=(
                *atmosphere_variables,
                *surface_level_variables,
            ),
            plane="horizontal_ground",
        ),
        TimeSeriesPoint(
            name=f"{name} (1.4 m)",
            slug=f"{slug}_human_height",
            coords=(*xy, human_height),
            variables=tuple(ground_level_variables),
            plane="horizontal_human_height",
        ),
        TimeSeriesPoint(
            name=f"{name} ({mid_height:g} m)",
            slug=f"{slug}_mid_height",
            coords=(*xy, mid_height),
            variables=tuple(atmosphere_variables),
        ),
    ]


def get_canyon_points(scenario: str) -> list[TimeSeriesPoint]:
    mid_height = get_building_height(scenario) / 2

    return [
        *get_canyon_side_points("windward", (118.0, 100.0), mid_height),
        *get_canyon_side_points("leeward", (100.0, 118.0), mid_height),
    ]


def get_building_points(scenario: str) -> list[TimeSeriesPoint]:
    roof_height = get_building_height(scenario)
    canopy_height = roof_height + 1.0

    staggered = scenario.startswith(STAGGERED_SCENARIOS)
    wide_canyon = scenario.startswith(("S1_2_", "S6_5_"))

    windward = (108.0, 108.0) if staggered else (118.0, 100.0)
    leeward = (108.0, 108.0) if staggered else (100.0, 118.0)

    # First and last grid cell centers of the building footprint.
    building_start = 115.0 if wide_canyon else 109.0
    building_end = 133.0 if wide_canyon else 127.0

    wall_bottom = 0.2
    wall_top = roof_height - 1.0
    roof_surface = roof_height + 1.0

    return [
        TimeSeriesPoint(
            name="Building façade, windward",
            slug="building_facade_windward",
            coords=(*windward, human_height),
            variables=tuple(facade_variables),
            orientation="Y",
            source_zone=SourceZone(
                start=(building_start, building_start, wall_bottom),
                end=(building_start, building_end, wall_top),
            ),
        ),
        TimeSeriesPoint(
            name="Building façade, leeward",
            slug="building_facade_leeward",
            coords=(*leeward, human_height),
            variables=tuple(facade_variables),
            orientation="X",
            source_zone=SourceZone(
                start=(building_start, building_start, wall_bottom),
                end=(building_end, building_start, wall_top),
            ),
        ),
        TimeSeriesPoint(
            name=f"Building roof ({roof_height:g} m)",
            slug="building_roof",
            coords=(118.0, 118.0, roof_height),
            variables=tuple(roof_variables),
            orientation="Z",
            source_zone=SourceZone(
                start=(building_start, building_start, roof_surface),
                end=(building_end, building_end, roof_surface),
            ),
        ),
        TimeSeriesPoint(
            name=f"Building canopy ({canopy_height:g} m)",
            slug="building_canopy",
            coords=(118.0, 118.0, canopy_height),
            variables=tuple(atmosphere_variables),
            plane="horizontal_building_canopy",
        ),
    ]


def get_time_series_points(scenario: str) -> list[TimeSeriesPoint]:
    return [
        *get_canyon_points(scenario),
        *get_building_points(scenario),
    ]


def export_time_series_points(
    scenario: str,
    ds: xr.Dataset,
    points: list[TimeSeriesPoint],
    output_directory: str,
):
    for point in points:
        x, y, z = point.coords

        for variable in point.variables:
            print(f"Exporting time series for {variable} at {point.coords}")

            variable_name = point.netcdf_variable(variable)
            record = {"requested_coords": {"x": x, "y": y, "z": z}}

            if point.source_zone is not None:
                try:
                    series = get_zone_time_series(ds, variable_name, point.source_zone)
                except (KeyError, ValueError) as error:
                    raise ValueError(
                        f"Failed to extract {variable_name} in {scenario} "
                        f"for {point.source_zone}: {error}"
                    ) from error

                data = pd.DataFrame({
                    "t": series["Time"].dt.strftime("%H:%M:%S").values,
                    "v": series.values,
                })
            else:
                data, true_coords = get_single_time_series_point_for_var_and_coords_dataframe(
                    ds,
                    variable_name,
                    point.coords,
                    filter_nan=point.orientation is not None,
                )
                record["true_coords"] = true_coords

            record["data"] = to_json_compatible(data.to_dict(orient="records"))

            save_json_for_scenario(
                record,
                output_directory,
                scenario,
                f"{variable}/timeSeries",
                point.slug,
            )


def get_zone_time_series(
    ds: xr.Dataset,
    variable_name: str,
    zone: SourceZone,
) -> xr.DataArray:
    """Average a rectangular surface over space, preserving time."""
    dimensions = (x_coords_name, y_coords_name, "GridsK")
    cell_sizes = {"GridsI": "SizeDX", "GridsJ": "SizeDY", "GridsK": "SizeDZ"}

    selection: dict[str, int | slice] = {}
    surface_dimensions = []
    for dim, start, end in zip(dimensions, zone.start, zone.end, strict=True):
        lower, upper = sorted((start, end))

        # Allow for floating-point precision in NetCDF coordinates.
        first, last = ds.indexes[dim].get_indexer(
            [lower, upper], method="nearest", tolerance=1e-5
        )
        if first == -1 or last == -1:
            raise ValueError(
                f"Zone bounds {lower}, {upper} do not match grid coordinates along {dim}"
            )

        if first == last:
            selection[dim] = first
        else:
            selection[dim] = slice(first, last + 1)
            surface_dimensions.append(dim)

    if len(surface_dimensions) != 2:
        raise ValueError(f"Expected a rectangular surface, got {zone}")

    surface = ds[variable_name].isel(selection).load()
    if not np.isfinite(surface.values).all():
        raise ValueError(f"Missing or invalid values in {variable_name} for {zone}")

    def get_cell_width(dim: str) -> xr.DataArray:
        widths = xr.DataArray(
            ds.attrs[cell_sizes[dim]],
            dims=(dim,),
            coords={dim: ds[dim]},
        )
        return widths.isel({dim: selection[dim]})

    dim_a, dim_b = surface_dimensions
    cell_areas = get_cell_width(dim_a) * get_cell_width(dim_b)
    if not np.isfinite(cell_areas.values).all() or (cell_areas <= 0).any():
        raise ValueError(f"Invalid cell areas for {zone}")

    return surface.weighted(cell_areas).mean(dim=surface_dimensions)


def get_single_time_series_point_for_var_and_coords_dataframe(
    ds,
    variable_name: str,
    coords: Coordinates,
    filter_nan: bool = False,
):
    x = coords[0] + 1.0 if coords[0] % 2 != 0 else coords[0]
    y = coords[1] + 1.0 if coords[1] % 2 != 0 else coords[1]

    variable = ds.data_vars[variable_name]

    selection = {x_coords_name: x, y_coords_name: y}
    columns_to_drop = [x_coords_name, y_coords_name]
    if "GridsK" in variable.dims and len(coords) > 2:
        selection["GridsK"] = coords[2]
        columns_to_drop.append("GridsK")
    elif "SoilLevels" in variable.dims and len(coords) > 2:
        selection["SoilLevels"] = abs(coords[2])
        columns_to_drop.append("SoilLevels")

    filtered = variable.where(variable.notnull(), drop=True) if filter_nan else variable
    point_data = filtered.sel(method="nearest", **selection)
    true_coords = {
        "x": float(point_data[x_coords_name].values),
        "y": float(point_data[y_coords_name].values),
        "z": float(point_data["GridsK"].values) if "GridsK" in point_data.coords else None,
    }

    df = point_data.to_dataframe().reset_index().rename(columns={variable_name: "v"}).drop(columns=columns_to_drop)
    df["t"] = df["Time"].dt.strftime('%H:%M:%S')
    df.drop(columns=["Time"], inplace=True)

    return df, true_coords

def export_depth_series_for_time_series_points(
    scenario: str,
    ds: xr.Dataset,
    points: list[TimeSeriesPoint],
    output_directory: str,
):
    for point in points:
        for variable in point.depth_variables:
            print(f"Exporting depth series for {variable} at {point.coords}")

            record = get_depth_series_for_var_coords_and_time_dataframe(
                ds,
                variable,
                point.coords,
            )

            save_json_for_scenario(
                record,
                output_directory,
                scenario,
                f"{variable}/depthSeries",
                point.slug,
            )


def get_depth_series_for_var_coords_and_time_dataframe(
    ds,
    variable_name: str,
    coords: Coordinates,
    filter_nan: bool = False,
):
    x = coords[0] + 1.0 if coords[0] % 2 != 0 else coords[0]
    y = coords[1] + 1.0 if coords[1] % 2 != 0 else coords[1]

    variable = ds.data_vars[variable_name]

    selection = {x_coords_name: x, y_coords_name: y}
    columns_to_drop = [x_coords_name, y_coords_name]

    filtered = variable.where(variable.notnull(), drop=True) if filter_nan else variable
    point_data = filtered.sel(method="nearest", **selection)
    true_coords = {
        "x": float(point_data[x_coords_name].values),
        "y": float(point_data[y_coords_name].values),
        "z": float(point_data["GridsK"].values) if "GridsK" in point_data else None,
    }

    df = point_data.to_dataframe().reset_index().rename(columns={variable_name: "v"}).drop(columns=columns_to_drop)
    depths = sorted(df["SoilLevels"].unique())
    result = {
        "requested_coords": {"x": coords[0], "y": coords[1]},
        "true_coords": true_coords,
        "depths_m": [float(d) for d in depths],
        "data": [
            {
                "t": str(time).replace("23:59", "24:00"),
                "v": group["v"].tolist()
            }
            for time, group in islice(df.groupby("Time"), 1, None)
        ]
    }
    
    return result


def export_depth_temporal_variations_for_time_series_points(
    scenario: str,
    ds: xr.Dataset,
    points: list[TimeSeriesPoint],
    output_directory: str,
):
    for point in points:
        for variable in point.depth_variables:
            print(f"Exporting depth temporal variations for {variable} at {point.coords}")

            record = get_depth_temporal_variations_for_var_and_coords_dataframe(
                ds,
                variable,
                point.coords,
            )

            save_json_for_scenario(
                record,
                output_directory,
                scenario,
                f"{variable}/depthTemporalVariations",
                point.slug,
            )


def get_depth_temporal_variations_for_var_and_coords_dataframe(
    ds,
    variable_name: str,
    coords: Coordinates,
    filter_nan: bool = False,
):
    x = coords[0] + 1.0 if coords[0] % 2 != 0 else coords[0]
    y = coords[1] + 1.0 if coords[1] % 2 != 0 else coords[1]

    variable = ds.data_vars[variable_name]

    selection = {x_coords_name: x, y_coords_name: y}
    columns_to_drop = [x_coords_name, y_coords_name]

    filtered = variable.where(variable.notnull(), drop=True) if filter_nan else variable
    point_data = filtered.sel(method="nearest", **selection)
    true_coords = {
        "x": float(point_data[x_coords_name].values),
        "y": float(point_data[y_coords_name].values),
        "z": float(point_data["GridsK"].values) if "GridsK" in point_data else None,
    }

    df = point_data.to_dataframe().reset_index().rename(columns={variable_name: "v"}).drop(columns=columns_to_drop)
    times = sorted(df["Time"].unique())
    result = {
        "requested_coords": {"x": coords[0], "y": coords[1]},
        "true_coords": true_coords,
        "times": [str(t) for t in times],
        "data": [
            {
                "d": float(depth),
                "v": group["v"].tolist()
            }
            for depth, group in df.groupby("SoilLevels")
        ]
    }

    return result


# Utility functions

def number_for_filename(n):
    return f"{n}".replace(".", "_")

def prettify_unit(unit: str) -> str:
    if type(unit) != str:
        return unit
    
    unit_mappings = {
        "degree Celsius": "°C",
        "m s-1": "m/s",
        "g kg-1": "g/kg",
        "W m-2": "W/m²",
        "W m-2 K-1": "W/m²K",
    }
    return unit_mappings.get(unit, unit)

def slice_to_array_of_arrays(df, index_column="y", columns="x", value_column="value"):
    to_2d = df.pivot(index=index_column, columns=columns, values=value_column)
    return to_2d.where(pd.notna(to_2d), None).values.tolist()

def to_json_compatible(value):
    """Recursively convert numpy types and arrays to JSON-compatible types."""
    if isinstance(value, (np.floating,)):
        return float(value)
    elif isinstance(value, (np.integer,)):
        return int(value)
    elif isinstance(value, (np.ndarray, list, tuple)):
        return [to_json_compatible(v) for v in value]
    elif isinstance(value, dict):
        return {k: to_json_compatible(v) for k, v in value.items()}
    elif isinstance(value, float):
        if math.isnan(value) or math.isinf(value):
            return None
        else:
            return value
    else:
        return value

def save_json(dict, path, pretty=False):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)  # ensure output dirs exist
    with open(path, "w") as f:
        if pretty:
            json.dump(dict, f, indent=4)
        else:
            json.dump(dict, f, separators=(',', ':'))

def save_json_for_scenario(dict, output_dir, scenario, dir_path, filename, pretty=False):
    match = re.match(r"^(S\d+(?:_\d+)?)(?:_.*)?", scenario)
    scenario_slug = match.group(1) if match else scenario
    output_dir = Path(f"./{output_dir}/scenarios/{scenario_slug}/{dir_path}")
    save_json(dict, output_dir / f"{filename}.json", pretty=pretty)

def save_slice_to_json(scenario, output_dir, variable_slug, time_index, slicer_slug, dict):
    save_json_for_scenario(dict, output_dir, scenario, f"{variable_slug}/time_{time_index}", slicer_slug)





if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Process a NetCDF file into JSON output maps."
    )
    parser.add_argument(
        "scenario_name", type=str, help="The name of the scenario (without .nc)"
    )
    parser.add_argument(
        "input_directory", type=str, help="Path to the directory containing the .nc file"
    )
    parser.add_argument(
        "output_directory",
        type=str,
        help="Path to the directory where the processed JSON files will be saved",
    )

    args = parser.parse_args()
    process_netcdf(args.scenario_name, args.input_directory, args.output_directory)
