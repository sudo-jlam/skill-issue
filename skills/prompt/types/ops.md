# Ops: system setup, servers, drivers, hardware, games

An ops prompt carries:

- The machine and OS (profile), and what changed recently (update, driver, new package, config).
- The exact symptom, the error text the user gave, and where the logs are.
- Act or only explain. Before any system change (packages, drivers, system config, services), the AI lists it with its undo command and waits for the user's OK.
- Constraints from the profile, such as isolated users or containers to keep.
- The check that proves it works, run by the AI where possible.

Questions worth asking: which machine; act or only explain.

## Grill

- Which machine, and can the AI reach it?
- Act, or only explain?
- May it reboot, restart services, install or remove packages?
- What must not be touched: isolated users, containers, configs?
- How will the user confirm it works?
