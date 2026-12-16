# CoEgoGuide

**Learning Handler-Aware Navigation for Robot Guide Dogs from Paired Robot and Human Egocentric Views**

Ruiping Liu<sup>1\*†</sup>, Wenjun Zhan<sup>1\*</sup>, Moyang Li<sup>2</sup>, Peter Seungjune Lee<sup>1</sup>, Silas Gramlich<sup>1</sup>, Qian Yin<sup>1</sup>, Shaofang Quan<sup>1</sup>, Shiyao Li<sup>3</sup>, Junwei Zheng<sup>1</sup>, Jieneng Chen<sup>4</sup>, Kunyu Peng<sup>1</sup>, Katja Mombaur<sup>1</sup>, Daniel Barath<sup>2</sup>, Rainer Stiefelhagen<sup>1</sup>

<sup>1</sup>Karlsruhe Institute of Technology · <sup>2</sup>ETH Zurich · <sup>3</sup>École Nationale des Ponts et Chaussées · <sup>4</sup>Stanford University<br>
<sup>\*</sup>Equal contribution · <sup>†</sup>Corresponding author

[**Project page**](https://ruipingl.github.io/CoEgoGuide/) · [**Paper (arXiv)**](https://arxiv.org/abs/2612.19403) · Data (coming soon) · Code (coming soon)

![CoEgoGuide overview: a handler walking with the robot guide dog, both camera paths in a 3-D map of the street, the CoEgoNav navigation task and a CoEgoQA question that the robot's view alone cannot answer](static/img/teaser.jpg)

## About

A robot guide dog has to keep two people safe: itself and its handler. Its camera sits 30–50 cm above the ground, so it misses hazards at the handler's height, such as branches, chest-high barriers and the crowd ahead. CoEgoGuide adds the handler's view, recorded by a smartphone worn on the chest.

**Dataset.** We built a recording system that pairs a quadruped robot with the chest-mounted phone. Sighted participants walk the way a blind handler does and steer the robot with a joystick on its handle. The dataset has:

- 178 trajectories, 9.79 hours and 20.7 km, recorded in three European cities
- synchronized multimodal recordings from the robot and the phone
- both camera trajectories aligned in one shared metric frame

**Benchmarks.** We define two offline benchmarks on the data:

- **CoEgoNav** (low level): point navigation. Predict the robot's next five waypoints toward a goal.
- **CoEgoQA** (high level): reasoning. 2,041 multiple-choice questions across ten tasks about the past, present and future.

**Results.** Adding the handler's view lowers average displacement error by up to 12.9% compared with robot-only post-training. It raises mean QA accuracy by 7.3 to 13.6 percentage points for all seven proprietary and open-weight MLLMs we tested.

## To do

- [x] Project page
- [x] Paper on [arXiv](https://arxiv.org/abs/2612.19403)
- [ ] Dataset release: synchronized robot and handler recordings with aligned camera trajectories
- [ ] CoEgoNav: data splits, training and evaluation code
- [ ] CoEgoQA: questions and evaluation code

Data and code will be released upon acceptance.

## Citation

```bibtex
@article{liu2026coegoguide,
  title     = {CoEgoGuide: Learning Handler-Aware Navigation for Robot Guide Dogs from Paired Robot and Human Egocentric Views},
  author    = {Liu, Ruiping and Zhan, Wenjun and Li, Moyang and Lee, Peter Seungjune and Gramlich, Silas and Yin, Qian and
               Quan, Shaofang and Li, Shiyao and Zheng, Junwei and Chen, Jieneng and Peng, Kunyu and Mombaur, Katja and
               Barath, Daniel and Stiefelhagen, Rainer},
  journal   = {arXiv preprint arXiv:2612.19403},
  year      = {2026}
}
```

Related work: the Co-Ego navigation system for guide dog robots ([arXiv:2603.20121](https://arxiv.org/abs/2603.20121)).

```bibtex
@inproceedings{liu2026coego,
  title     = {Not an Obstacle for Dog, but a Hazard for Human: A Co-Ego Navigation System for Guide Dog Robots},
  author    = {Liu, Ruiping and Zhang, Jingqi and Zheng, Junwei and Chen, Yufan and Lee, Peter Seungjune and Wen, Di and
               Peng, Kunyu and Zhang, Jiaming and Yang, Kailun and Mombaur, Katja and Stiefelhagen, Rainer},
  booktitle = {IEEE International Conference on Systems, Man, and Cybernetics (SMC)},
  year      = {2026},
  note      = {arXiv:2603.20121}
}
```
