const express = require("express");
const router = express.Router();
const controller = require("../controllers/trainingController");

router.post("/training", controller.postTraining);
router.post("/training/bulk", controller.postTrainingBulk);
router.delete("/training/:id", controller.deleteTrainingId);
router.post("/training/bulk-delete", controller.postTrainingBulkDelete);
router.post("/training-programs", controller.postTrainingPrograms);
router.put("/training-programs/:id", controller.putTrainingProgramsId);
router.delete("/training-programs/:id", controller.deleteTrainingProgramsId);
router.post("/college-trainings", controller.postCollegeTrainings);
router.post("/college-trainings/bulk", controller.postCollegeTrainingsBulk);
router.post("/college-trainings/sync", controller.postCollegeTrainingsSync);
router.put("/college-trainings/:id", controller.putCollegeTrainingsId);
router.delete("/college-trainings/:id", controller.deleteCollegeTrainingsId);
router.post("/trainers", controller.postTrainers);
router.put("/trainers/:id", controller.putTrainersId);
router.delete("/trainers/:id", controller.deleteTrainersId);
router.get("/training-schedule", controller.getTrainingSchedule);
router.post("/training-schedule", controller.postTrainingSchedule);

module.exports = router;
